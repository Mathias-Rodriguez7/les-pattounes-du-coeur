import { siteOrigin } from '#lib/server/siteUrl.ts';
import { fail, type RequestEvent } from '@sveltejs/kit';
import { z } from 'zod';
import prisma from '#lib/server/prisma.ts';
import { hasAdminRole } from '#lib/server/permissions/roles.ts';
import { isEmailBlacklisted } from '#lib/server/accountStatus.ts';
import { sendApplicationFormEmail } from '#lib/server/mailer.ts';
import {
	hashInvitationToken,
	invitationExpiry,
	newInvitationToken
} from '#lib/server/invitations/token.ts';
import type { KnownPerson } from '#lib/types/form.ts';

// Une FA qui veut devenir bénévole (ou l'inverse) : l'admin lui envoie le lien du formulaire
// de candidature. Elle suit ensuite le circuit classique : candidature, traitement, invitation
// (son compte est rattaché à son profil existant, voir persistVolunteer / persistHost).
// Le lien est personnel (?lien=…, 14 jours) : le formulaire s'ouvre rempli avec ce que
// l'association sait déjà d'elle, et saute l'étape « Vos coordonnées ».

const schema = z.object({
	profilId: z.uuid('Personne introuvable'),
	kind: z.enum(['HOST', 'VOLUNTEER'])
});

/** Le formulaire s'ouvre tout seul sur la page Agir */
const FORM_PARAM = { HOST: 'fa', VOLUNTEER: 'benevole' } as const;

export async function sendApplicationFormAction({ request, locals, url }: RequestEvent) {
	if (!hasAdminRole(locals.user)) {
		return fail(403, { success: false, error: 'Réservé aux admins' });
	}
	const parsed = schema.safeParse(Object.fromEntries(await request.formData()));
	if (!parsed.success) return fail(400, { success: false, error: 'Personne introuvable' });
	const { profilId, kind } = parsed.data;

	const profil = await prisma.profil.findUnique({
		where: { id: profilId },
		select: {
			email: true,
			firstName: true,
			host: { select: { id: true } },
			volunteer: { select: { id: true } }
		}
	});
	if (!profil) return fail(404, { success: false, error: 'Personne introuvable' });
	if (kind === 'HOST' && profil.host) {
		return fail(409, { success: false, error: 'Elle est déjà famille d’accueil' });
	}
	if (kind === 'VOLUNTEER' && profil.volunteer) {
		return fail(409, { success: false, error: 'Elle est déjà bénévole' });
	}
	if (await isEmailBlacklisted(profil.email)) {
		return fail(409, { success: false, error: 'Personne sur liste noire : envoi impossible' });
	}

	const { token, tokenHash } = newInvitationToken();
	await prisma.applicationLink.create({
		data: { tokenHash, profilId, kind, expiresAt: invitationExpiry() }
	});

	try {
		await sendApplicationFormEmail({
			to: profil.email,
			firstName: profil.firstName,
			kind,
			url: `${siteOrigin(url.origin)}/agir?formulaire=${FORM_PARAM[kind]}&lien=${token}`
		});
	} catch (error) {
		console.error('Erreur envoi du formulaire de candidature :', error);
		return fail(500, { success: false, error: 'L’e-mail n’a pas pu partir. Réessayez.' });
	}
	return {
		success: true,
		message:
			kind === 'HOST' ? 'Formulaire FA envoyé par e-mail' : 'Formulaire bénévole envoyé par e-mail'
	};
}

/**
 * Le lien personnel reçu par email (?lien=…) : la personne, si le lien est valide, pas
 * expiré, et pour ce formulaire. Sinon null (le formulaire s'ouvre vide, comme avant).
 */
export async function knownPersonFromLink(
	token: string | null,
	kind: 'HOST' | 'VOLUNTEER'
): Promise<KnownPerson | null> {
	if (!token || token.length > 100) return null;
	const link = await prisma.applicationLink.findUnique({
		where: { tokenHash: hashInvitationToken(token) },
		select: {
			kind: true,
			expiresAt: true,
			profil: {
				select: {
					firstName: true,
					lastName: true,
					email: true,
					phone: true,
					address: true,
					postalCode: true,
					city: true,
					district: true
				}
			}
		}
	});
	if (!link || link.kind !== kind || link.expiresAt < new Date()) return null;
	return link.profil;
}

/**
 * La candidature est envoyée : le lien personnel ne sert plus. On le supprime, pour que
 * personne d'autre ne voie les coordonnées préremplies en le rouvrant.
 */
export async function consumeApplicationLink(
	token: FormDataEntryValue | null,
	kind: 'HOST' | 'VOLUNTEER'
) {
	if (typeof token !== 'string' || !token || token.length > 100) return;
	await prisma.applicationLink.deleteMany({
		where: { tokenHash: hashInvitationToken(token), kind }
	});
}
