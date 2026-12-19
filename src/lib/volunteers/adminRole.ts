// =====================================================================
// Qui gère les admins (signalement n°6) : les membres du bureau (présidente, vice-présidente,
// trésorière, secrétaire dans l'organigramme). Tant que le bureau est vide, toutes les admins,
// pour ne jamais bloquer l'outil. La même règle pour modifier le bureau lui-même : sinon une
// admin pourrait s'y ajouter, puis changer les rôles.
// Ce fichier est PUR (pas de base) : la lecture du bureau est dans server/permissions/admins.ts
// =====================================================================

export const ADMIN_ROLE_MESSAGE =
	'Seuls les membres du bureau peuvent donner ou retirer le rôle admin.';
export const BUREAU_EDIT_MESSAGE = 'Seuls les membres du bureau peuvent modifier le bureau.';

/** Peut-elle donner ou retirer le rôle admin, et modifier le bureau ? */
export function mayManageAdmins(
	user: { id: string; isAdmin: boolean },
	bureauIds: readonly string[]
): boolean {
	if (!user.isAdmin) return false;
	return bureauIds.length === 0 || bureauIds.includes(user.id);
}

/** Le changement donne ou retire le rôle admin (un rôle absent du formulaire ne change rien) */
export function touchesAdminRole(currentRole: string, nextRole: string | undefined): boolean {
	if (!nextRole || nextRole === currentRole) return false;
	return currentRole === 'ADMIN' || nextRole === 'ADMIN';
}
