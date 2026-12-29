import prisma from '#lib/server/prisma.ts';
import { OPEN_FORM_STATUSES } from '#lib/constants/forms.ts';
import type { CancelAdoptionInput, CreateAdoptionInput } from '#lib/schemas/adoption.ts';
import { CatStatus, FormStatus } from '@prisma/client';
import { isEmailBlacklisted } from '../accountStatus';
import { formatDateNum, todayDateOnly } from '#lib/utils/date.ts';
import type { MediaData } from '#lib/server/media/mutations.ts';
import { deleteFiles } from '#lib/server/storage.ts';
import { ADOPTABLE_STATUSES } from '#lib/constants/adoption.ts';
import { dayToDate, isTrialOver, trialEndFrom } from '#lib/adoptions/dates.ts';

/** L'adoptant est blacklisté et personne n'a autorisé l'adoption : l'action affiche la raison */
export class BlacklistedAdopterError extends Error {
	constructor() {
		super('Cet adoptant est blacklisté');
	}
}

/** La note ajoutée aux autres demandes du chat, quand il est adopté par une autre famille */
const REJECTED_NOTE = 'Chat adopté par une autre famille.';

/**
 * @param allowBlacklisted true seulement si une ADMIN a coché « J'ai pris connaissance de la liste
 *        noire » (vérifié par l'action) : l'adoption est alors permise, et tracée dans la demande.
 * @param past le chat est DÉJÀ adopté (repris des anciens tableaux) : on enregistre son adoption
 *        après coup. Le certificat vétérinaire, le contrat et le certificat d'engagement sont
 *        alors facultatifs (souvent sur papier).
 */
export async function createAdoption(
	input: CreateAdoptionInput,
	contract: MediaData | null,
	commitment: MediaData | null,
	{ allowBlacklisted = false, past = false }: { allowBlacklisted?: boolean; past?: boolean } = {}
) {
	return prisma.$transaction(async (tx) => {
		// 0. Adoptant blacklisté : bloqué, sauf autorisation explicite d'une admin
		const isBlacklisted = await isEmailBlacklisted(input.email, tx);
		if (isBlacklisted && !allowBlacklisted) {
			throw new BlacklistedAdopterError();
		}
		// 1. Vérifier que le chat est disponible
		const cat = await tx.cat.findUnique({
			where: { id: input.catId },
			select: {
				id: true,
				status: true,
				name: true,
				// Le certificat vétérinaire : obligatoire pour adopter, admins comprises
				_count: { select: { documents: { where: { kind: 'VET_CERTIFICATE' } } } }
			}
		});

		if (!cat) throw new Error('Chat introuvable');
		if (past) {
			if (cat.status !== CatStatus.ADOPTED) throw new Error(`${cat.name} n’est pas adopté`);
		} else {
			if (!ADOPTABLE_STATUSES.includes(cat.status)) {
				throw new Error(`${cat.name} doit être « Disponible » pour être adopté`);
			}
			if (cat._count.documents === 0) {
				throw new Error('Ajoutez d’abord le certificat vétérinaire dans les documents du chat');
			}
		}

		// 2. Vérifier qu'il n'a pas déjà une adoption en cours (essai ou définitive)
		const existingAdoption = await tx.adoption.findFirst({
			where: { catId: input.catId, status: { in: ['TRIAL', 'FINAL'] } }
		});

		if (existingAdoption) throw new Error('Ce chat a déjà une adoption');

		// 3. Créer ou mettre à jour le profil (upsert sur l'email)
		const profil = await tx.profil.upsert({
			where: { email: input.email },
			update: {
				firstName: input.firstName,
				lastName: input.lastName,
				phone: input.phone,
				address: input.address,
				city: input.city,
				postalCode: input.postalCode,
				district: input.district ?? undefined,
				birthDate: input.birthDate ?? undefined
			},
			create: {
				email: input.email,
				firstName: input.firstName,
				lastName: input.lastName,
				phone: input.phone,
				address: input.address,
				city: input.city,
				postalCode: input.postalCode,
				district: input.district ?? null,
				birthDate: input.birthDate ?? null
			}
		});

		// 4. Créer l'adoption, à SA date (choisie dans le formulaire). Elle commence par une période
		//    d'essai, dont la bénévole a choisi la durée et qui part de cette date. Une adoption
		//    ancienne dont l'essai est fini peut être enregistrée directement comme définitive
		const adoptedAt = dayToDate(input.adoptedAt);
		const trialEndsAt = trialEndFrom(input.adoptedAt, input.trialMonths);
		const final = input.alreadyFinal === 'true';
		if (final && !isTrialOver(input.adoptedAt, input.trialMonths)) {
			throw new Error(
				`La période d’essai se termine le ${formatDateNum(trialEndsAt)} : l’adoption ne peut pas encore être définitive`
			);
		}
		const adoption = await tx.adoption.create({
			data: {
				catId: input.catId,
				profilId: profil.id,
				adoptedAt,
				trialEndsAt,
				...(final && {
					status: 'FINAL' as const,
					// Le jour exact n'est pas connu : la fin de la période d'essai
					finalizedAt: trialEndsAt,
					icadTransferredAt: trialEndsAt
				})
			}
		});

		// 5. Passer le chat en ADOPTED (sa réservation, s'il en avait une, s'arrête là).
		//    La date d'adoption reprise des Sheets est vidée : l'adoption la porte maintenant
		await tx.cat.update({
			where: { id: input.catId },
			data: { status: CatStatus.ADOPTED, reservedAt: null, reservedById: null, adoptedAt: null }
		});

		// Le contrat et le départ de la FA : à la date de l'adoption
		const today = adoptedAt;

		// 6. Le contrat et le certificat d'engagement, liés au chat ET à l'adoption, créés dans la
		//    MÊME transaction : jamais d'adoption sans eux, ni de document sans adoption
		for (const [kind, media] of [
			['ADOPTION_CONTRACT', contract],
			['ADOPTION_COMMITMENT', commitment]
		] as const) {
			// Adoption enregistrée après coup : un document absent est simplement sauté
			if (!media) continue;
			await tx.catDocument.create({
				data: {
					cat: { connect: { id: input.catId } },
					adoption: { connect: { id: adoption.id } },
					kind,
					date: today,
					media: { create: media }
				}
			});
		}

		// 7. Le chat quitte sa famille d'accueil
		await tx.placement.updateMany({
			// Et ses propositions ou transferts en cours sont clos
			where: {
				catId: input.catId,
				status: { in: ['PROPOSED', 'TRANSFER', 'ACTIVE', 'PAUSED'] }
			},
			data: { status: 'ENDED', endDate: today }
		});

		// 8. La demande liée (s'il y en a une) est acceptée, et garde le chat adopté.
		//    Blacklist passée outre : on le note dans la demande (trace de la décision)
		if (input.formId) {
			const request = await tx.form.findUnique({
				where: { id: input.formId },
				select: { notes: true }
			});
			const today = new Date().toLocaleDateString('fr-FR', { timeZone: 'Europe/Paris' });
			const overrideNote = isBlacklisted
				? `Adoption autorisée le ${today} malgré la blacklist (décision admin).`
				: null;
			await tx.form.update({
				where: { id: input.formId },
				data: {
					status: FormStatus.APPROVED,
					decidedAt: new Date(),
					catId: input.catId,
					...(overrideNote && {
						notes: [request?.notes, overrideNote].filter(Boolean).join('\n')
					})
				}
			});
		}

		// 9. Les autres demandes en attente pour ce chat sont refusées, avec la raison
		const otherRequests = await tx.form.findMany({
			where: {
				catId: input.catId,
				status: { in: OPEN_FORM_STATUSES },
				...(input.formId && { id: { not: input.formId } })
			},
			select: { id: true, notes: true, email: true, data: true }
		});
		for (const other of otherRequests) {
			await tx.form.update({
				where: { id: other.id },
				data: {
					status: FormStatus.REJECTED,
					decidedAt: new Date(),
					// On AJOUTE la raison aux notes existantes, sans les effacer
					notes: [other.notes, REJECTED_NOTE].filter(Boolean).join('\n')
				}
			});
		}

		// Les personnes refusées, pour leur écrire APRÈS la transaction (un email ne s'annule pas)
		const rejected = otherRequests.map((other) => ({
			email: other.email,
			firstName: (other.data as { firstName?: string } | null)?.firstName ?? null
		}));
		return { adoption, rejected, catName: cat.name };
	});
}

/**
 * Fin de la période d'essai : l'adoption devient définitive.
 * - uniquement depuis TRIAL, et pas avant trialEndsAt ;
 * - la bénévole a vérifié la stérilisation : la fiche du chat est mise à jour si besoin ;
 * - elle a changé le propriétaire sur l'I-CAD : la date est enregistrée sur l'adoption ;
 * - ménage de la galerie : on garde UNE photo (la principale, sinon la plus ancienne),
 *   on supprime les autres photos et les vidéos. Les PDF (contrat, documents, soins) restent.
 */
export async function finalizeAdoption(adoptionId: string) {
	const today = todayDateOnly();

	const removedFiles = await prisma.$transaction(async (tx) => {
		const adoption = await tx.adoption.findUnique({
			where: { id: adoptionId },
			select: {
				status: true,
				trialEndsAt: true,
				catId: true,
				cat: { select: { isSterilize: true, isAlreadySterilized: true } }
			}
		});

		if (!adoption) throw new Error('Adoption introuvable');
		if (adoption.status !== 'TRIAL') {
			throw new Error('Cette adoption n’est pas en période d’essai');
		}
		if (adoption.trialEndsAt > today) {
			throw new Error(
				`La période d’essai se termine le ${formatDateNum(adoption.trialEndsAt)} : finalisation impossible avant`
			);
		}

		// 1. L'adoption devient définitive
		await tx.adoption.update({
			where: { id: adoptionId },
			data: { status: 'FINAL', finalizedAt: today, icadTransferredAt: today }
		});

		// 2. Stérilisation vérifiée : la fiche du chat le reflète
		if (!adoption.cat.isSterilize && !adoption.cat.isAlreadySterilized) {
			await tx.cat.update({ where: { id: adoption.catId }, data: { isSterilize: true } });
		}

		// 3. Ménage de la galerie
		const gallery = await tx.mediaCat.findMany({
			where: { catId: adoption.catId },
			orderBy: { createdAt: 'asc' },
			select: {
				id: true,
				isPrimary: true,
				file: { select: { id: true, type: true, storageKey: true, isPrivate: true } }
			}
		});

		const keep =
			gallery.find((m) => m.isPrimary && m.file.type === 'IMAGE') ??
			gallery.find((m) => m.file.type === 'IMAGE');
		const toRemove = gallery.filter((m) => m.id !== keep?.id);

		// La photo gardée devient la principale (si elle ne l'était pas)
		if (keep && !keep.isPrimary) {
			await tx.mediaCat.update({ where: { id: keep.id }, data: { isPrimary: true } });
		}

		if (toRemove.length > 0) {
			// MediaCat d'abord (elle pointe vers Media), puis les lignes Media
			await tx.mediaCat.deleteMany({ where: { id: { in: toRemove.map((m) => m.id) } } });
			await tx.media.deleteMany({ where: { id: { in: toRemove.map((m) => m.file.id) } } });
		}

		return toRemove.map((m) => m.file);
	});

	// 4. Les fichiers sur S3, APRÈS la transaction : si elle échoue, rien n'est perdu.
	// Un échec ici ne doit pas annuler la finalisation (déjà enregistrée) : on le note.
	try {
		await deleteFiles(removedFiles.map(({ storageKey, isPrivate }) => ({ storageKey, isPrivate })));
	} catch (error) {
		console.error('finalizeAdoption : fichiers non supprimés sur S3', error);
	}

	return { removedCount: removedFiles.length };
}

/**
 * Annuler une adoption : le chat revient à l'association (pendant l'essai OU après, même définitive).
 * - l'adoption passe en CANCELLED, avec la date de retour et la raison (facultative) ;
 * - le chat repasse disponible ou en socialisation, au choix de la bénévole ;
 *   disponible ET visible : il est « republié » (publishedAt), pour revenir dans les News chats ;
 * - le document de retour (facultatif) est rangé avec le chat ET l'adoption.
 * Le chat n'a plus de famille d'accueil : la bénévole doit lui en trouver une (placement).
 */
export async function cancelAdoption(input: CancelAdoptionInput, returnDocument: MediaData | null) {
	const today = todayDateOnly();

	return prisma.$transaction(async (tx) => {
		const adoption = await tx.adoption.findUnique({
			where: { id: input.adoptionId },
			select: { status: true, catId: true, cat: { select: { isVisible: true } } }
		});

		if (!adoption) throw new Error('Adoption introuvable');
		if (adoption.status === 'CANCELLED') throw new Error('Cette adoption est déjà annulée');

		// 1. L'adoption est annulée, avec la date et la raison
		await tx.adoption.update({
			where: { id: input.adoptionId },
			data: { status: 'CANCELLED', endDate: today, cancelReason: input.reason ?? null }
		});

		// 2. Le chat revient : nouveau statut, et republication s'il est de nouveau adoptable
		const republish = input.catStatus === 'AVAILABLE' && adoption.cat.isVisible;
		await tx.cat.update({
			where: { id: adoption.catId },
			data: { status: input.catStatus, ...(republish && { publishedAt: new Date() }) }
		});

		// 3. Le document de retour, s'il y en a un
		if (returnDocument) {
			await tx.catDocument.create({
				data: {
					cat: { connect: { id: adoption.catId } },
					adoption: { connect: { id: input.adoptionId } },
					kind: 'ADOPTION_RETURN',
					date: today,
					note: input.reason ?? null,
					media: { create: returnDocument }
				}
			});
		}
	});
}
