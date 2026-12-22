import { addCareDocumentsAction } from '#lib/server/cares/mutations.ts';
import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import prisma from '#lib/server/prisma.ts';
import { hasAdminRole, requireUser } from '#lib/server/permissions/roles.ts';
import { listSos } from '#lib/server/sos/queries.ts';
import { linksTo, pageTasks } from '#lib/server/dashboard/pageTasks.ts';
import {
	assignSosAction,
	addSosHelperAction,
	removeSosHelperAction,
	createSosAction,
	dismissSosAction,
	reopenSosAction,
	closeSosAction,
	takeSosAction,
	updateSosAction,
	validateSosAction,
	mergeSosAction,
	saveSosReporterAction,
	removeSosReporterAction,
	linkSosAction,
	unlinkSosAction
} from '#lib/server/sos/actions.ts';
import { createCat } from '#lib/server/cats/mutations.ts';
import { createFreeCatAction } from '#lib/server/cats/freeCat.ts';
import { activeVeterinarianOptions } from '#lib/server/veterinarians/queries.ts';

// La page SOS : les admins valident les nouveaux SOS ; toutes les bénévoles voient ensuite
// ceux du pool (« À prendre ») et peuvent en prendre un en charge.
// Le contact de la personne qui signale est retiré par listSos quand on n'a pas le droit de le voir
export const load: PageServerLoad = async ({ locals }) => {
	const user = requireUser(locals);
	const isAdmin = hasAdminRole(user);

	const [sosList, volunteers, veterinarians, overviewTasks] = await Promise.all([
		listSos(user),
		// « Confier à » (admin) : les bénévoles actives
		isAdmin
			? prisma.volunteer.findMany({
					where: { actif: 'ACTIVE' },
					select: { id: true, profil: { select: { firstName: true, lastName: true } } },
					orderBy: { profil: { firstName: 'asc' } }
				})
			: [],
		// « Chat libre » depuis un SOS : le vétérinaire de la stérilisation
		activeVeterinarianOptions(),
		// « À faire sur les SOS » (quand aucun SOS n'est ouvert) : à valider, à prendre, sans nouvelles
		pageTasks(user, linksTo('sos'))
	]);

	return {
		sosList,
		isAdmin,
		// Le filtre « Pris en charge : par moi »
		userId: user.id,
		volunteers: volunteers.map((v) => ({
			id: v.id,
			name: `${v.profil.firstName} ${v.profil.lastName}`
		})),
		veterinarians,
		overviewTasks
	};
};

export const actions: Actions = {
	createSos: createSosAction,
	// Depuis un SOS : un chat libre (attrapé, stérilisé, relâché)
	createFreeCat: createFreeCatAction,
	// Le PDF de la stérilisation, joint juste après la création du chat libre
	addCareDocuments: async (event) => {
		const result = await addCareDocumentsAction(event);
		return result.success ? result : fail(400, result);
	},
	takeSos: takeSosAction,
	updateSos: updateSosAction,
	assignSos: assignSosAction,
	// Les bénévoles en renfort (admin)
	addSosHelper: addSosHelperAction,
	removeSosHelper: removeSosHelperAction,
	dismissSos: dismissSosAction,
	reopenSos: reopenSosAction,
	closeSos: closeSosAction,
	// La validation (admin) : envoyer dans le pool, ou fondre dans un autre SOS (le même)
	validateSos: validateSosAction,
	mergeSos: mergeSosAction,
	// Les personnes qui signalent
	saveSosReporter: saveSosReporterAction,
	removeSosReporter: removeSosReporterAction,
	// Les SOS liés (le même endroit)
	linkSos: linkSosAction,
	unlinkSos: unlinkSosAction,

	// « Créer un chat » depuis un SOS : le même code que la page Chats (+ le lien au SOS)
	createCat: async ({ request, locals }) => {
		const result = await createCat({ request, locals });
		if (!result.success) return fail(400, result);
		return result;
	}
};
