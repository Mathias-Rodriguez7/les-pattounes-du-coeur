import { addCareDocumentsAction } from '#lib/server/cares/mutations.ts';
import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import prisma from '#lib/server/prisma.ts';
import { linksTo, pageTasks } from '#lib/server/dashboard/pageTasks.ts';
import { createCat, updateCat, deleteCat } from '#lib/server/cats/mutations.ts';
import {
	createPlacements,
	updatePlacement,
	deletePlacement
} from '#lib/server/placements/mutations.ts';
import type { UpdatePlacementInput } from '#lib/schemas/placement.ts';
import { createSickness, updateSickness, deleteSickness } from '#lib/server/sickness/mutations.ts';
import { createCatVolunteer, deleteCatVolunteer } from '#lib/server/catVolunteer/mutations.ts';
import { createCatDocument, deleteCatDocument } from '#lib/server/catDocuments/mutations.ts';
import { canManageCat, canManagePlacement } from '#lib/server/permissions/cat.ts';
import { catFullArgs } from '#lib/types/cat.ts';
import { hostFullArgs } from '#lib/types/host.ts';
import { createCare, deleteCare } from '#lib/server/cares/mutations.ts';
import { activeVeterinarianOptions } from '#lib/server/veterinarians/queries.ts';
import { linkableSosOptions, sosViewsByIds } from '#lib/server/sos/queries.ts';
import { linkCatSosAction } from '#lib/server/sos/actions.ts';
import {
	approvePublicationAction,
	refusePublicationAction,
	requestPublicationAction
} from '#lib/server/cats/publication.ts';
import { reserveCatAction } from '#lib/server/cats/reservation.ts';
import { deleteFormAction } from '#lib/server/forms/delete.ts';
import type { Prisma } from '@prisma/client';
import {
	convertFreeCatAction,
	createFreeCatAction,
	updateFreeCatAction
} from '#lib/server/cats/freeCat.ts';
import {
	addCatMedia,
	setPrimaryCatMedia,
	deleteCatMedia,
	updateCatMediaFocalPoint
} from '#lib/server/catMedia/mutations.ts';
import { finalizeAdoption, cancelAdoption } from '#lib/server/adoptions/mutations.ts';
import { finalizeAdoptionSchema, cancelAdoptionSchema } from '#lib/schemas/adoption.ts';
import { prepareMedia, discardUpload, type MediaData } from '#lib/server/media/mutations.ts';
import { createAdoptionAction } from '#lib/server/adoptions/actions.ts';
import { addToBlacklistAction } from '#lib/server/blacklist/actions.ts';
import { addCatNoteAction, deleteCatNoteAction, notesByCat } from '#lib/server/cats/notes.ts';
import { attachBlacklist, findActiveBlacklists } from '#lib/server/accountStatus.ts';
import { updateForm, rejectForm, markFormInProgress } from '#lib/server/forms/mutations.ts';
import { zodFieldErrors } from '#lib/utils/zodErrors.ts';
import { hasAdminRole, requireUser } from '#lib/server/permissions/roles.ts';

export const load: PageServerLoad = async ({ locals }) => {
	// Tous les rôles ont accès à la page : il suffit d'être connectée
	const user = requireUser(locals);

	try {
		const volunteerId = user.id;
		const isAdmin = hasAdminRole(user);

		// ✅ ADMIN voit tout, MANAGER/COMMUNICATION voient seulement leurs chats assignés
		// Une COMMUNICATION voit aussi les chats proposés à l'adoption : elle les valide
		const isCommunication = user.role === 'COMMUNICATION';
		const catsWhere: Prisma.CatWhereInput = isAdmin
			? {}
			: isCommunication
				? {
						OR: [
							{ volunteers: { some: { volunteerId } } },
							{ publicationRequestedAt: { not: null } }
						]
					}
				: { volunteers: { some: { volunteerId } } };

		const yearStart = new Date(new Date().getFullYear(), 0, 1);

		const [cats, managedByUser, incompleteProfiles, visibleCats, socializingCats, adoptedThisYear] =
			await Promise.all([
				prisma.cat.findMany({
					where: catsWhere,
					...catFullArgs,
					orderBy: { createdAt: 'desc' }
				}),

				prisma.cat.count({
					where: { volunteers: { some: { volunteerId } } }
				}),

				prisma.cat.count({
					where: {
						...catsWhere,
						// Incomplet = compatibilité pas encore renseignée (null), et non plus « Non »
						OR: [{ isOkCat: null }, { isOkDog: null }, { isOutside: null }]
					}
				}),

				prisma.cat.count({
					where: { ...catsWhere, isVisible: true }
				}),

				prisma.cat.count({
					where: { ...catsWhere, status: 'SOCIALIZE' }
				}),

				prisma.cat.count({
					where: {
						...catsWhere,
						status: 'ADOPTED',
						updatedAt: { gte: yearStart }
					}
				})
			]);

		// Avec leurs placements : nécessaires pour le score de compatibilité et « Chats actuels »
		const hosts = await prisma.host.findMany(hostFullArgs);

		// Juste ce qu'il faut pour la liste « Associer une bénévole »
		const volunteers = await prisma.volunteer.findMany({
			select: { id: true, profil: { select: { firstName: true, lastName: true } } }
		});

		// Les demandes en attente ET l'adoptant de chaque chat, avec leur éventuelle blacklist :
		// UNE requête pour tous les emails (pas une par chat)
		const adopterEmail = (cat: (typeof cats)[number]) => cat.adoptions[0]?.profil?.email;
		const blacklists = await findActiveBlacklists(
			cats.flatMap((cat) => [
				...cat.forms.map((form) => form.email),
				...(adopterEmail(cat) ? [adopterEmail(cat)!] : [])
			])
		);
		// La carte « Signalement » : le SOS de chaque chat (contact retiré si on n'a pas le droit)
		const sosById = await sosViewsByIds(
			cats.flatMap((cat) => (cat.sosId ? [cat.sosId] : [])),
			user
		);
		// Les notes internes : tout chat de cette page est le sien, ou elle est admin ou
		// communication. Les trois peuvent lire ses notes (canUseCatNotes)
		const notes = await notesByCat(cats.map((cat) => cat.id));
		const catsWithOwnership = cats.map((cat) => ({
			...cat,
			notes: notes.get(cat.id) ?? [],
			sos: cat.sosId ? (sosById.get(cat.sosId) ?? null) : null,
			forms: cat.forms.map((form) => attachBlacklist(form, blacklists)),
			adopterBlacklist: blacklists.get(adopterEmail(cat)?.trim().toLowerCase() ?? '') ?? null,
			isMine: cat.volunteers.some((cv) => cv.volunteerId === volunteerId),
			// Peut le modifier : admin, sa bénévole, ou une COMMUNICATION qui doit valider sa publication
			canManage:
				isAdmin ||
				cat.volunteers.some((cv) => cv.volunteerId === volunteerId) ||
				(isCommunication && !!cat.publicationRequestedAt)
		}));

		return {
			cats: catsWithOwnership,
			stats: {
				managedByUser,
				incompleteProfiles,
				visibleCats,
				socializingCats,
				adoptedThisYear
			},
			hosts,
			volunteers,
			// La liste « Vétérinaire » d'un nouveau soin
			veterinarians: await activeVeterinarianOptions(),
			// « Rattacher à un SOS » (carte Signalement d'un chat sans SOS)
			linkableSos: await linkableSosOptions(user),
			isAdmin,
			// Le panneau vide (aucun chat choisi) : ses tâches sur des chats, les plus urgentes d'abord
			// La vue d'ensemble : ses tâches qui mènent à un chat
			catTasks: await pageTasks(user, linksTo('cat'))
		};
	} catch (error) {
		console.error('Erreur lors du chargement des chats:', error);
		throw error;
	}
};

export const actions: Actions = {
	// Carte « Signalement » : rattacher le chat à un SOS (ou l'en détacher)
	linkCatSos: linkCatSosAction,

	// Publication : proposer (bénévole du chat), valider ou refuser (admin, communication)
	requestPublication: requestPublicationAction,
	reserveCat: reserveCatAction,
	// Une demande d'adoption ouverte depuis la fiche du chat : « Supprimer » (admin)
	deleteForm: deleteFormAction,
	approvePublication: approvePublicationAction,
	refusePublication: refusePublicationAction,

	// Chats libres : créer, modifier, passer en chat asso
	createFreeCat: createFreeCatAction,
	// Le PDF de la stérilisation, joint juste après la création du chat libre
	addCareDocuments: async (event) => {
		const result = await addCareDocumentsAction(event);
		return result.success ? result : fail(400, result);
	},
	updateFreeCat: updateFreeCatAction,
	convertFreeCat: convertFreeCatAction,

	// ==========================================
	// ACTION: Cat
	// ==========================================
	createCat: async ({ request, locals }) => {
		try {
			const result = await createCat({ request, locals });
			if (!result.success) {
				return fail(400, result);
			}
			return result;
		} catch (error) {
			console.error('Erreur création chat:', error);
			return fail(500, { success: false, error: 'Une erreur est survenue. Réessayez.' });
		}
	},

	updateCat: async ({ request, locals }) => {
		try {
			const result = await updateCat({ request, locals });
			if (!result.success) {
				return fail(400, result);
			}
			return result;
		} catch (error) {
			console.error('Erreur updateCat:', error);
			return fail(500, { success: false, error: 'Une erreur est survenue. Réessayez.' });
		}
	},

	deleteCat: async ({ request, locals }) => {
		try {
			const result = await deleteCat({ request, locals });
			if (!result.success) return fail(400, result);
			return result;
		} catch (error) {
			console.error('Erreur deleteCat:', error);
			return fail(500, { success: false, error: 'Une erreur est survenue. Réessayez.' });
		}
	},

	// ==========================================
	// ACTION: Placement
	// Mêmes droits que le chat : admin, ou bénévole associée
	// ==========================================
	createPlacement: async ({ request, locals }) => {
		try {
			if (!locals.user) {
				return fail(401, { success: false, error: 'Non autorisé' });
			}

			const formData = await request.formData();

			const catId = formData.get('catId')?.toString() ?? '';
			const hostIds = formData.getAll('hostIds').map((v) => v.toString());
			const type = formData.get('type')?.toString() ?? '';
			const status = formData.get('status')?.toString() ?? '';

			if (!catId) {
				return fail(400, { success: false, error: 'catId manquant' });
			}

			if (hostIds.length === 0) {
				return fail(400, { success: false, error: 'Aucun hôte sélectionné' });
			}

			if (!(await canManageCat(locals.user, catId))) {
				return fail(403, { success: false, error: 'Vous n’avez pas le droit de placer ce chat' });
			}

			const result = await createPlacements({ catId, hostIds, type, status });

			if (!result.success) {
				return fail(400, result);
			}

			return result;
		} catch (error) {
			console.error('Erreur createPlacement:', error);
			return fail(500, { success: false, error: 'Une erreur est survenue. Réessayez.' });
		}
	},

	updatePlacement: async ({ request, locals }) => {
		try {
			if (!locals.user) {
				return fail(401, { success: false, error: 'Non autorisé' });
			}

			const formData = await request.formData();
			const placementId = formData.get('placementId')?.toString();

			if (!placementId) {
				return fail(400, { success: false, error: 'placementId manquant' });
			}

			// Le chat est lu en base, pas dans le formulaire
			if (!(await canManagePlacement(locals.user, placementId))) {
				return fail(403, {
					success: false,
					error: 'Vous n’avez pas le droit de modifier ce placement'
				});
			}

			// ⚠️ Mêmes noms que les champs de PlacementEditForm (startDate / endDate)
			const input = {
				hostId: formData.get('hostId')?.toString() || undefined,
				type: formData.get('type')?.toString() || undefined,
				status: formData.get('status')?.toString() || undefined,
				startDate: formData.get('startDate')?.toString() || null,
				endDate: formData.get('endDate')?.toString() || null
			};

			const result = await updatePlacement(placementId, input as UpdatePlacementInput);

			if (!result.success) {
				return fail(400, result);
			}

			return result;
		} catch (error) {
			console.error('Erreur updatePlacement:', error);
			return fail(500, { success: false, error: 'Une erreur est survenue. Réessayez.' });
		}
	},

	deletePlacement: async ({ request, locals }) => {
		try {
			if (!locals.user) {
				return fail(401, { success: false, error: 'Non autorisé' });
			}

			const formData = await request.formData();
			const placementId = formData.get('placementId')?.toString();

			if (!placementId) {
				return fail(400, { success: false, error: 'placementId manquant' });
			}

			if (!(await canManagePlacement(locals.user, placementId))) {
				return fail(403, {
					success: false,
					error: 'Vous n’avez pas le droit de supprimer ce placement'
				});
			}

			const result = await deletePlacement(placementId);

			if (!result.success) {
				return fail(400, result);
			}

			return result;
		} catch (error) {
			console.error('Erreur deletePlacement:', error);
			return fail(500, { success: false, error: 'Une erreur est survenue. Réessayez.' });
		}
	},

	// ==========================================
	// ACTION: Sickness
	// ==========================================
	createSickness: async ({ request, locals }) => {
		try {
			const result = await createSickness({ request, locals });
			if (!result.success) {
				return fail(400, result);
			}
			return result;
		} catch (error) {
			console.error('Erreur createSickness:', error);
			return fail(500, { success: false, error: 'Une erreur est survenue. Réessayez.' });
		}
	},

	updateSickness: async ({ request, locals }) => {
		try {
			const result = await updateSickness({ request, locals });
			if (!result.success) {
				return fail(400, result);
			}
			return result;
		} catch (error) {
			console.error('Erreur updateSickness:', error);
			return fail(500, { success: false, error: 'Une erreur est survenue. Réessayez.' });
		}
	},

	deleteSickness: async ({ request, locals }) => {
		try {
			const result = await deleteSickness({ request, locals });
			if (!result.success) {
				return fail(400, result);
			}
			return result;
		} catch (error) {
			console.error('Erreur deleteSickness:', error);
			return fail(500, { success: false, error: 'Une erreur est survenue. Réessayez.' });
		}
	},

	// ==========================================
	// ACTION: CatVolunteer
	// ==========================================
	assignCatVolunteer: async ({ request, locals }) => {
		try {
			const result = await createCatVolunteer({ request, locals });
			if (!result.success) {
				return fail(400, result);
			}
			return result;
		} catch (error) {
			console.error('Erreur assignCatVolunteer:', error);
			return fail(500, { success: false, error: 'Une erreur est survenue. Réessayez.' });
		}
	},

	removeCatVolunteer: async ({ request, locals }) => {
		try {
			const result = await deleteCatVolunteer({ request, locals });
			if (!result.success) {
				return fail(400, result);
			}
			return result;
		} catch (error) {
			console.error('Erreur removeCatVolunteer:', error);
			return fail(500, { success: false, error: 'Une erreur est survenue. Réessayez.' });
		}
	},

	// ==========================================
	// ACTION: Documents du chat
	// ==========================================
	createCatDocument: async ({ request, locals }) => {
		try {
			const result = await createCatDocument({ request, locals });
			if (!result.success) return fail(400, result);
			return result;
		} catch (error) {
			console.error('Erreur createCatDocument:', error);
			return fail(500, { success: false, error: 'Une erreur est survenue. Réessayez.' });
		}
	},

	deleteCatDocument: async ({ request, locals }) => {
		try {
			const result = await deleteCatDocument({ request, locals });
			if (!result.success) return fail(400, result);
			return result;
		} catch (error) {
			console.error('Erreur deleteCatDocument:', error);
			return fail(500, { success: false, error: 'Une erreur est survenue. Réessayez.' });
		}
	},

	// ==========================================
	// ACTION: Adoption — annulation (retour du chat), même après une adoption définitive
	// ==========================================
	cancelAdoption: async ({ request, locals }) => {
		if (!locals.user) {
			return fail(401, { success: false, error: 'Non autorisé' });
		}
		const user = locals.user;

		const parsed = cancelAdoptionSchema.safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) {
			return fail(400, {
				success: false,
				error: 'Erreur de validation',
				errors: zodFieldErrors(parsed.error)
			});
		}
		const { adoptionId, mediaStorageKey, mediaOriginalName } = parsed.data;

		// Le droit se vérifie sur le chat de l'adoption, lu en base (pas envoyé par le navigateur).
		// (Sans ce droit, l'envoi du document sur S3 a déjà été refusé : rien à nettoyer.)
		const adoption = await prisma.adoption.findUnique({
			where: { id: adoptionId },
			select: { catId: true }
		});
		if (!adoption || !(await canManageCat(user, adoption.catId))) {
			return fail(403, {
				success: false,
				error: 'Vous n’avez pas le droit d’annuler cette adoption'
			});
		}

		// Document de retour facultatif : supprimé de S3 s'il n'a pas été rattaché (même logique
		// que la création d'adoption)
		let documentAttached = false;
		try {
			let returnDocument: MediaData | null = null;
			if (mediaStorageKey) {
				const prepared = await prepareMedia(
					'catDocument',
					{ storageKey: mediaStorageKey, originalName: mediaOriginalName },
					adoption.catId
				);
				if (!prepared.ok) {
					return fail(400, {
						success: false,
						error: prepared.error,
						errors: { media: [prepared.error] }
					});
				}
				returnDocument = prepared.data;
			}

			try {
				await cancelAdoption(parsed.data, returnDocument);
				documentAttached = true;
				return {
					success: true,
					message: 'Adoption annulée. Pensez à trouver une famille d’accueil au chat.'
				};
			} catch (error) {
				// Les messages de cancelAdoption sont écrits pour l'utilisatrice
				const message = error instanceof Error ? error.message : 'Erreur inconnue';
				return fail(400, { success: false, error: message });
			}
		} finally {
			if (mediaStorageKey && !documentAttached) {
				await discardUpload(user, 'catDocument', mediaStorageKey, adoption.catId);
			}
		}
	},

	// ==========================================
	// ACTION: care du chat
	// ==========================================
	createCare: async ({ request, locals }) => {
		try {
			const result = await createCare({ request, locals });
			if (!result.success) return fail(400, result);
			return result;
		} catch (error) {
			console.error('Erreur createCare:', error);
			return fail(500, { success: false, error: 'Une erreur est survenue. Réessayez.' });
		}
	},

	deleteCare: async ({ request, locals }) => {
		try {
			const result = await deleteCare({ request, locals });
			if (!result.success) return fail(400, result);
			return result;
		} catch (error) {
			console.error('Erreur deleteCare:', error);
			return fail(500, { success: false, error: 'Une erreur est survenue. Réessayez.' });
		}
	},

	// ==========================================
	// ACTION: Media du chat
	// ==========================================
	addCatMedia: async ({ request, locals }) => {
		try {
			const result = await addCatMedia({ request, locals });
			if (!result.success) return fail(400, result);
			return result;
		} catch (error) {
			console.error('Erreur addCatMedia:', error);
			return fail(500, { success: false, error: 'Une erreur est survenue. Réessayez.' });
		}
	},

	setPrimaryCatMedia: async ({ request, locals }) => {
		try {
			const result = await setPrimaryCatMedia({ request, locals });
			if (!result.success) return fail(400, result);
			return result;
		} catch (error) {
			console.error('Erreur setPrimaryCatMedia:', error);
			return fail(500, { success: false, error: 'Une erreur est survenue. Réessayez.' });
		}
	},

	updateCatMediaFocalPoint: async ({ request, locals }) => {
		try {
			const result = await updateCatMediaFocalPoint({ request, locals });
			if (!result.success) return fail(400, result);
			return result;
		} catch (error) {
			console.error('Erreur updateCatMediaFocalPoint:', error);
			return fail(500, { success: false, error: 'Une erreur est survenue. Réessayez.' });
		}
	},

	deleteCatMedia: async ({ request, locals }) => {
		try {
			const result = await deleteCatMedia({ request, locals });
			if (!result.success) return fail(400, result);
			return result;
		} catch (error) {
			console.error('Erreur deleteCatMedia:', error);
			return fail(500, { success: false, error: 'Une erreur est survenue. Réessayez.' });
		}
	},

	// ==========================================
	// ACTION: Demandes d'adoption du chat — mêmes fonctions que la page Formulaires
	// (les panneaux envoient à ?/updateForm et ?/rejectForm : la page doit les avoir)
	// ==========================================
	updateForm: async ({ request, locals }) => {
		try {
			const result = await updateForm({ request, locals });
			if (!result.success) return fail(400, result);
			return result;
		} catch (error) {
			console.error('Erreur mise à jour demande:', error);
			return fail(500, { success: false, error: 'Une erreur est survenue. Réessayez.' });
		}
	},

	// « Je commence » : la demande passe « en cours de traitement »
	markFormInProgress: async ({ request, locals }) => {
		const result = await markFormInProgress({ request, locals });
		if (!result.success) return fail(400, result);
		return result;
	},

	rejectForm: async ({ request, locals }) => {
		try {
			const result = await rejectForm({ request, locals });
			if (!result.success) return fail(400, result);
			return result;
		} catch (error) {
			console.error('Erreur refus demande:', error);
			return fail(500, { success: false, error: 'Une erreur est survenue. Réessayez.' });
		}
	},

	// ==========================================
	// ACTION: Adoption — depuis la fiche du chat
	// ==========================================
	createAdoption: createAdoptionAction,
	// Depuis la carte Adoptant (admin uniquement)
	addToBlacklist: addToBlacklistAction,
	// Les notes internes d'un chat
	addCatNote: addCatNoteAction,
	deleteCatNote: deleteCatNoteAction,

	finalizeAdoption: async ({ request, locals }) => {
		if (!locals.user) {
			return fail(401, { success: false, error: 'Non autorisé' });
		}

		const parsed = finalizeAdoptionSchema.safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) {
			return fail(400, {
				success: false,
				error: 'Erreur de validation',
				errors: zodFieldErrors(parsed.error)
			});
		}
		const { adoptionId } = parsed.data;

		// Le droit se vérifie sur le chat de l'adoption, lu en base (pas envoyé par le navigateur)
		const adoption = await prisma.adoption.findUnique({
			where: { id: adoptionId },
			select: { catId: true }
		});
		if (!adoption || !(await canManageCat(locals.user, adoption.catId))) {
			return fail(403, {
				success: false,
				error: 'Vous n’avez pas le droit de finaliser cette adoption'
			});
		}

		try {
			const { removedCount } = await finalizeAdoption(adoptionId);
			const removedMessage =
				removedCount === 0
					? ''
					: removedCount === 1
						? ' 1 média de la galerie a été supprimé.'
						: ` ${removedCount} médias de la galerie ont été supprimés.`;
			return { success: true, message: `Adoption définitive 🎉${removedMessage}` };
		} catch (error) {
			// Les messages de finalizeAdoption sont écrits pour l'utilisatrice
			const message = error instanceof Error ? error.message : 'Erreur inconnue';
			return fail(400, { success: false, error: message });
		}
	}
};
