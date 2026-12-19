import { ADMIN_ACCOUNT_MESSAGE, canManageAccount } from '#lib/volunteers/adminRole.ts';
import { fail, type RequestEvent } from '@sveltejs/kit';
import { z } from 'zod';
import { addToBlacklistSchema, liftBlacklistSchema } from '#lib/schemas/blacklist.ts';
import {
	addToBlacklist,
	liftBlacklist,
	BlacklistError,
	volunteerRoleByEmail
} from './mutations.ts';
import { zodFieldErrors } from '#lib/utils/zodErrors.ts';
import { hasAdminRole } from '#lib/server/permissions/roles.ts';

// =====================================================================
// Actions PARTAGÉES : chaque page qui affiche un bouton « blacklist » les déclare
// dans son `actions` (comme createAdoptionAction).
// Pourquoi pas une seule action sur /dashboard/blacklist ? Depuis SvelteKit 3,
// un formulaire `use:enhance` qui envoie vers une AUTRE page navigue vers elle :
// l'admin quitterait la fiche du chat ou de la demande.
// =====================================================================

type ActionEvent = Pick<RequestEvent, 'request' | 'locals'>;

/** Réservé à l'admin : la décision vient TOUJOURS du serveur, jamais du navigateur */
function adminName(locals: App.Locals): string | null {
	const user = locals.user;
	// `!user ||` : hasAdminRole renvoie un simple booléen, TypeScript ne sait pas qu'après
	// lui, `user` n'est plus null. Le test explicite le lui dit.
	if (!user || !hasAdminRole(user)) return null;
	return `${user.profil.firstName} ${user.profil.lastName}`;
}

async function parse<T extends z.ZodType>(request: Request, schema: T) {
	const formData = Object.fromEntries(await request.formData());
	return schema.safeParse(formData);
}

export async function addToBlacklistAction({ request, locals }: ActionEvent) {
	if (!adminName(locals)) {
		return fail(403, { error: 'Seule l’administratrice peut blacklister' });
	}

	const parsed = await parse(request, addToBlacklistSchema);
	if (!parsed.success) {
		return fail(400, {
			error: 'Vérifiez les champs',
			errors: zodFieldErrors(parsed.error)
		});
	}

	// Garde-fou : se blacklister désactiverait SON compte, et plus personne ne pourrait lever la
	// blacklist (réservé à l'admin). On refuse avant même d'écrire en base.
	if (parsed.data.email === locals.user?.profil.email.trim().toLowerCase()) {
		return fail(400, {
			error: 'Vous ne pouvez pas vous blacklister vous-même',
			errors: { email: ['C’est votre propre email'] }
		});
	}

	// Une co-admin ne blackliste pas une admin ou une co-admin (signalement n°6)
	const targetRole = await volunteerRoleByEmail(parsed.data.email);
	if (targetRole && !canManageAccount(locals.user?.role, targetRole)) {
		return fail(403, { error: ADMIN_ACCOUNT_MESSAGE, errors: { email: [ADMIN_ACCOUNT_MESSAGE] } });
	}

	try {
		await addToBlacklist(parsed.data);
		return { success: true, message: `${parsed.data.email} est blacklisté` };
	} catch (e) {
		if (e instanceof BlacklistError) return fail(409, { error: e.message });
		console.error('Erreur blacklistage :', e);
		return fail(500, { error: 'Erreur lors de la blacklistage' });
	}
}

export async function liftBlacklistAction({ request, locals }: ActionEvent) {
	const liftedBy = adminName(locals);
	if (!liftedBy) {
		return fail(403, { error: 'Seule l’administratrice peut lever une blacklist' });
	}

	const parsed = await parse(request, liftBlacklistSchema);
	if (!parsed.success) {
		return fail(400, {
			error: 'Vérifiez les champs',
			errors: zodFieldErrors(parsed.error)
		});
	}

	try {
		await liftBlacklist(parsed.data, liftedBy);
		return { success: true, message: 'Blacklist levée' };
	} catch (e) {
		if (e instanceof BlacklistError) return fail(409, { error: e.message });
		console.error('Erreur levée de blacklist :', e);
		return fail(500, { error: 'Erreur lors de la levée' });
	}
}
