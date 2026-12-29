// src/lib/server/adoptions/actions.ts
import { fail } from '@sveltejs/kit';
import { OPEN_FORM_STATUSES } from '#lib/constants/forms.ts';
import prisma from '#lib/server/prisma.ts';
import { createAdoptionWithContractSchema } from '#lib/schemas/adoption.ts';
import { createAdoption, BlacklistedAdopterError } from './mutations';
import { findActiveBlacklists } from '#lib/server/accountStatus.ts';
import { canManageForm } from '#lib/server/permissions/form.ts';
import { canManageCat } from '#lib/server/permissions/cat.ts';
import { prepareMedia, discardUpload } from '#lib/server/media/mutations.ts';
import { zodFieldErrors } from '#lib/utils/zodErrors.ts';
import { hasAdminRole } from '#lib/server/permissions/roles.ts';
import { sendAdoptedElsewhereEmail } from '#lib/server/mailer.ts';

type Args = { request: Request; locals: App.Locals };

/**
 * L'action « créer une adoption », partagée par deux pages :
 * - Formulaires : depuis une demande (formId obligatoire côté interface) ;
 * - Chats (CatPanel) : depuis la fiche du chat, avec ou sans demande liée.
 * Un seul code : une règle corrigée ici l'est pour les deux pages.
 */
export async function createAdoptionAction({ request, locals }: Args) {
	// Le load protège l'affichage, pas les actions : on vérifie ici
	if (!locals.user) {
		return fail(401, { error: 'Vous devez être connecté' });
	}
	const user = locals.user;

	const parsed = createAdoptionWithContractSchema.safeParse(
		Object.fromEntries(await request.formData())
	);
	if (!parsed.success) {
		return fail(400, {
			error: 'Erreur de validation',
			errors: zodFieldErrors(parsed.error)
		});
	}
	const {
		formId,
		catId,
		mediaStorageKey,
		mediaOriginalName,
		commitmentStorageKey,
		commitmentOriginalName,
		blacklistOverride
	} = parsed.data;
	// Passer outre la blacklist : réservé à l'admin. Pour une bénévole, la case est ignorée
	const allowBlacklisted = blacklistOverride === 'true' && hasAdminRole(user);

	// À partir d'ici, le contrat et le certificat sont déjà sur S3. Quelle que soit la sortie
	// (refus, erreur, exception), le `finally` les supprime s'ils n'ont pas été rattachés.
	let contractAttached = false;

	try {
		// 1. Le chat proposé est bien sous sa responsabilité
		if (!(await canManageCat(user, catId))) {
			return fail(403, { error: 'Ce chat n’est pas sous votre responsabilité' });
		}

		// 2. Une demande liée ? Elle doit exister, être traitable, et concerner ce chat
		if (formId) {
			const adoptionRequest = await prisma.form.findUnique({
				where: { id: formId },
				select: { type: true, catId: true, assignedToId: true, status: true }
			});
			if (!adoptionRequest || !adoptionRequest.type.startsWith('ADOPTION')) {
				return fail(404, { error: 'Demande introuvable' });
			}
			if (!OPEN_FORM_STATUSES.includes(adoptionRequest.status)) {
				return fail(400, { error: 'Cette demande a déjà été traitée' });
			}
			if (!(await canManageForm(user, adoptionRequest))) {
				return fail(403, { error: 'Vous n’êtes pas autorisée à traiter cette demande' });
			}

			// Une demande précise ne peut aboutir qu'à l'adoption de SON chat
			if (adoptionRequest.type === 'ADOPTION_SPECIFIC' && adoptionRequest.catId !== catId) {
				return fail(400, { error: 'Cette demande concerne un autre chat' });
			}

			// Une demande libre : on ne propose QUE ses propres chats, même en admin
			// (canManageCat laisse l'admin passer sur tous les chats, d'où ce contrôle en plus)
			if (adoptionRequest.type === 'ADOPTION_FLEXIBLE') {
				const isOwnCat = await prisma.catVolunteer.count({
					where: { catId, volunteerId: user.id }
				});
				if (isOwnCat === 0) {
					return fail(403, {
						error: 'Vous ne pouvez proposer que les chats dont vous avez la charge'
					});
				}
			}
		}

		// 3. Un chat DÉJÀ adopté (repris des anciens tableaux) : on enregistre son adoption après
		//    coup, et les documents deviennent facultatifs. Sinon, contrat et certificat obligatoires
		const catRow = await prisma.cat.findUnique({ where: { id: catId }, select: { status: true } });
		const past = catRow?.status === 'ADOPTED';
		if (!past && (!mediaStorageKey || !commitmentStorageKey)) {
			return fail(400, {
				error: 'Ajoutez le contrat et le certificat d’engagement signés',
				errors: {
					...(!mediaStorageKey && { media: ['Le contrat signé est obligatoire'] }),
					...(!commitmentStorageKey && {
						commitment: ['Le certificat d’engagement signé est obligatoire']
					})
				}
			});
		}

		// Le contrat : vérifié sur S3, dans le dossier de CE chat, bucket privé
		let contract = null;
		if (mediaStorageKey) {
			const prepared = await prepareMedia(
				'catDocument',
				{ storageKey: mediaStorageKey, originalName: mediaOriginalName },
				catId
			);
			if (!prepared.ok) {
				return fail(400, { error: prepared.error, errors: { media: [prepared.error] } });
			}
			contract = prepared.data;
		}
		// Le certificat d'engagement : les mêmes vérifications
		let commitment = null;
		if (commitmentStorageKey) {
			const prepared = await prepareMedia(
				'catDocument',
				{ storageKey: commitmentStorageKey, originalName: commitmentOriginalName },
				catId
			);
			if (!prepared.ok) {
				return fail(400, { error: prepared.error, errors: { commitment: [prepared.error] } });
			}
			commitment = prepared.data;
		}

		// 4. Tout est vérifié : on crée l'adoption (et tout le reste) en une transaction
		try {
			const { adoption, rejected, catName } = await createAdoption(
				parsed.data,
				contract,
				commitment,
				{ allowBlacklisted, past }
			);
			contractAttached = true;

			// Les autres demandes ont été refusées : un email type à chaque personne.
			// allSettled : un email qui échoue n'empêche pas les autres de partir
			const volunteer = {
				name: `${user.profil.firstName} ${user.profil.lastName}`,
				email: user.profil.email
			};
			const catsUrl = `${new URL(request.url).origin}/adoptions/chat`;
			const results = await Promise.allSettled(
				rejected.map((person) =>
					sendAdoptedElsewhereEmail({
						to: person.email,
						firstName: person.firstName,
						catName,
						volunteer,
						catsUrl
					})
				)
			);
			const failedEmails = results.filter((result) => result.status === 'rejected').length;
			if (failedEmails > 0)
				console.error(`❌ ${failedEmails} email(s) « chat adopté » non envoyé(s)`);

			const rejectedCount = rejected.length;
			const rejectedMessage =
				(rejectedCount === 0
					? ''
					: rejectedCount === 1
						? ' 1 autre demande a été refusée (email envoyé).'
						: ` ${rejectedCount} autres demandes ont été refusées (emails envoyés).`) +
				(failedEmails > 0 ? ` ⚠️ ${failedEmails} email(s) n’ont pas pu partir.` : '');

			return {
				success: true,
				adoptionId: adoption.id,
				message:
					(adoption.status === 'FINAL'
						? 'Adoption enregistrée (définitive).'
						: `Adoption créée (période d’essai de ${parsed.data.trialMonths} mois).`) +
					rejectedMessage
			};
		} catch (err) {
			// Blacklist : on renvoie la raison, pour que le dialogue l'affiche
			// (et propose la case d'autorisation… à l'admin seulement)
			if (err instanceof BlacklistedAdopterError) {
				const entry = (await findActiveBlacklists([parsed.data.email])).values().next().value;
				return fail(409, {
					error: hasAdminRole(user)
						? 'Adoptant blacklisté : cochez la case pour autoriser l’adoption'
						: 'Adoptant blacklisté : seule une administratrice peut autoriser cette adoption',
					blacklist: entry ?? null,
					canOverride: hasAdminRole(user)
				});
			}
			// Les messages de createAdoption sont écrits pour l'utilisatrice (« Le chat … n'est pas adoptable »)
			const message = err instanceof Error ? err.message : 'Erreur inconnue';
			return fail(400, { error: message });
		}
	} finally {
		if (!contractAttached) {
			if (mediaStorageKey) await discardUpload(user, 'catDocument', mediaStorageKey, catId);
			if (commitmentStorageKey)
				await discardUpload(user, 'catDocument', commitmentStorageKey, catId);
		}
	}
}
