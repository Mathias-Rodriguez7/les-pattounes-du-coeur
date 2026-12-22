import type { LayoutServerLoad } from './$types';
import { countMyDueAdoptions } from '#lib/server/adoptions/queries.ts';
import { countNewSos } from '#lib/server/sos/queries.ts';
import { canPublishCats } from '#lib/permissions/publication.ts';
import prisma from '#lib/server/prisma.ts';
import { formsToHandleWhere } from '#lib/server/permissions/form.ts';
import { hasAdminRole } from '#lib/server/permissions/roles.ts';

export const load: LayoutServerLoad = async ({ locals }) => {
	// Les rappels de la sidebar : uniquement pour une bénévole connectée.
	// Recalculés après chaque action (enhance → update() relance les load) : le badge suit.
	const [dueAdoptionsCount, newSosCount, catsToPublishCount, formsToHandleCount] = locals.user
		? await Promise.all([
				countMyDueAdoptions(locals.user.id),
				countNewSos(locals.user),
				// Les chats proposés à l'adoption : pour celles qui les publient (admin, communication)
				canPublishCats(locals.user.role)
					? prisma.cat.count({ where: { publicationRequestedAt: { not: null } } })
					: 0,
				// Les demandes qui l'attendent, pas encore commencées : la pastille « Formulaires »
				prisma.form.count({
					where: formsToHandleWhere(locals.user.id, hasAdminRole(locals.user))
				})
			])
		: [0, 0, 0, 0];

	// Le nombre de chats à adopter, affiché dans le menu public (« 12 chats attendent… »).
	// Pour tout le monde : une bénévole connectée voit aussi le site public avec sa navbar.
	const adoptableCatsCount = await prisma.cat.count({
		// Sans les chats réservés : ils ont déjà une famille (review : « 5 chats » avec Câline réservée)
		where: { isVisible: true, status: 'AVAILABLE', reservedAt: null }
	});

	return {
		user: locals.user,
		dueAdoptionsCount,
		// Les SOS à prendre (et à valider, pour l'admin) : la pastille du lien « SOS »
		newSosCount,
		catsToPublishCount,
		formsToHandleCount,
		adoptableCatsCount
	};
};
