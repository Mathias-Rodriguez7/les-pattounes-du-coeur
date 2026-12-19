// =====================================================================
// Admin et co-admin (signalement n°6). La co-admin a tous les pouvoirs de l'admin, SAUF :
// - changer le rôle d'une bénévole (le sien compris) ;
// - toucher au compte d'une admin ou d'une autre co-admin (supprimer, arrêter, blacklister) ;
// - modifier le bureau de l'organigramme.
// Ce fichier est PUR (pas de base) : utilisable côté serveur et côté navigateur.
// =====================================================================

type Role = string | null | undefined;

/** Les rôles qui ont les pouvoirs d'administration */
export const ADMIN_LEVEL_ROLES = ['ADMIN', 'CO_ADMIN'] as const;

/** Admin ou co-admin : les pouvoirs d'administration */
export function isAdminLevel(role: Role): boolean {
	return role === 'ADMIN' || role === 'CO_ADMIN';
}

/** Changer le rôle d'une bénévole, modifier le bureau : l'admin seulement */
export function canChangeRoles(role: Role): boolean {
	return role === 'ADMIN';
}

/** Supprimer, arrêter ou blacklister ce compte : l'admin toujours, la co-admin hors des admins */
export function canManageAccount(actorRole: Role, targetRole: Role): boolean {
	return actorRole === 'ADMIN' || (isAdminLevel(actorRole) && !isAdminLevel(targetRole));
}

export const ROLE_CHANGE_MESSAGE = 'Seules les admins peuvent changer le rôle d’une bénévole.';
export const ADMIN_ACCOUNT_MESSAGE =
	'Seules les admins peuvent supprimer, arrêter ou blacklister le compte d’une admin ou d’une co-admin.';
export const BUREAU_EDIT_MESSAGE = 'Seules les admins peuvent modifier le bureau.';
