import { isAdminLevel } from '#lib/volunteers/adminRole.ts';
import { redirect } from '@sveltejs/kit';
import type { VolunteerRole } from '@prisma/client';
import type { AppUser } from '#lib/types/user.ts';

// =====================================================================
// LA règle « qui est admin », écrite UNE fois pour tout le serveur.
// locals.user est rechargé depuis la base à CHAQUE requête (hooks.server.ts) :
// inutile de relire le rôle en base dans une page ou une action.
// =====================================================================

/**
 * Les pouvoirs d'administration ? Admin OU co-admin (signalement n°6). Accepte locals.user, ou un
 * bénévole lu en base (tout objet avec un `role`). Ce que la co-admin ne peut pas faire (changer
 * un rôle, le bureau, les comptes admin) : canChangeRoles / canManageAccount (lib/volunteers/adminRole.ts)
 */
export function hasAdminRole(user: { role: VolunteerRole } | null | undefined): boolean {
	return isAdminLevel(user?.role);
}

/**
 * Pour un `load` : la personne doit être connectée, sinon direction la page de connexion
 * (la même règle pour toutes les pages du dashboard).
 * Renvoie l'utilisatrice, typée NON nulle pour la suite du code.
 * ⚠️ redirect() fonctionne en lançant une exception : appeler AVANT un try/catch.
 */
export function requireUser(locals: App.Locals): AppUser {
	if (!locals.user) redirect(302, '/login');
	return locals.user;
}

/**
 * Pour le `load` d'une page réservée à l'admin (même règle : AVANT un try/catch).
 * Connectée mais pas admin : retour au dashboard.
 */
export function requireAdmin(
	locals: App.Locals,
	fallback: '/' | '/dashboard' = '/dashboard'
): AppUser {
	const user = requireUser(locals);
	if (!hasAdminRole(user)) redirect(302, fallback);
	return user;
}
