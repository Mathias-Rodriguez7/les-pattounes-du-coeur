import type { Actions, PageServerLoad } from './$types';
import { hasAdminRole, requireUser } from '#lib/server/permissions/roles.ts';
import { canChangeRoles } from '#lib/volunteers/adminRole.ts';
import { loadOrganigramme, organigrammeChoices } from '#lib/server/organigramme/queries.ts';
import {
	deleteDutyAction,
	deletePoleAction,
	moveBandAction,
	moveDutyAction,
	movePoleAction,
	saveBureauAction,
	saveDutyAction,
	savePoleAction
} from '#lib/server/organigramme/actions.ts';

// Toutes les bénévoles voient l'organigramme et le fonctionnement ; seule l'admin les modifie
export const load: PageServerLoad = async ({ locals }) => {
	const user = requireUser(locals);
	const isAdmin = hasAdminRole(user);
	const [org, choices] = await Promise.all([
		loadOrganigramme(),
		isAdmin ? organigrammeChoices() : Promise.resolve([])
	]);
	// Le bureau : l'admin seulement, pas la co-admin (signalement n°6)
	return { org, isAdmin, choices, canEditBureau: canChangeRoles(user.role) };
};

export const actions: Actions = {
	saveBureau: saveBureauAction,
	savePole: savePoleAction,
	deletePole: deletePoleAction,
	movePole: movePoleAction,
	saveDuty: saveDutyAction,
	deleteDuty: deleteDutyAction,
	moveDuty: moveDutyAction,
	moveBand: moveBandAction
};
