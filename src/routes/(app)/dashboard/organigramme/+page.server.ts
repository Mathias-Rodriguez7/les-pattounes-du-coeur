import type { Actions, PageServerLoad } from './$types';
import { hasAdminRole, requireUser } from '#lib/server/permissions/roles.ts';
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
	return { org, isAdmin, choices };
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
