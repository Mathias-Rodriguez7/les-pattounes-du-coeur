// =====================================================================
// La dernière admin active ne peut pas perdre son rôle ni passer en STOP : plus personne ne
// validerait les SOS ni ne gérerait les comptes. (Même idée que la suppression de compte,
// voir departure/plan.ts.) Fonction pure : testée dans lastAdmin.test.ts.
// =====================================================================

type Role = 'ADMIN' | 'CO_ADMIN' | 'MANAGER' | 'COMMUNICATION';
type Activity = 'ACTIVE' | 'BREAK' | 'STOP';

export const LAST_ADMIN_CHANGE_MESSAGE =
	'C’est la seule admin active : nommez une autre admin avant de changer son rôle ou de la passer en STOP.';

/** Une admin qui peut agir : rôle Admin, et pas en STOP (une pause ne retire pas les droits) */
export const isWorkingAdmin = (role: Role, actif: Activity | null) =>
	role === 'ADMIN' && actif !== 'STOP';

/**
 * Le changement retire-t-il la dernière admin active ?
 * @param current la bénévole avant le changement
 * @param next les champs envoyés (absent = inchangé)
 * @param workingAdmins le nombre d'admins actives, elle comprise
 */
export function removesLastAdmin(
	current: { role: Role; actif: Activity | null },
	next: { role?: Role; actif?: Activity | null },
	workingAdmins: number
): boolean {
	const before = isWorkingAdmin(current.role, current.actif);
	const after = isWorkingAdmin(
		next.role ?? current.role,
		next.actif === undefined ? current.actif : next.actif
	);
	return before && !after && workingAdmins <= 1;
}
