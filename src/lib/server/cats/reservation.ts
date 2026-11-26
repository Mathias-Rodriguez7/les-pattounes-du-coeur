import { fail, type RequestEvent } from '@sveltejs/kit';
import { z } from 'zod';
import prisma from '#lib/server/prisma.ts';
import { canManageCat } from '#lib/server/permissions/cat.ts';
import { ADOPTABLE_STATUSES } from '#lib/constants/adoption.ts';

// « Réserver » un chat : une famille est en cours. Le chat reste sur le site avec un bandeau,
// mais on ne peut plus demander à l'adopter. La bénévole du chat ou l'admin (droits relus en
// base) ; la réservation tombe toute seule à l'adoption (createAdoption).

const schema = z.object({
	catId: z.uuid('Chat invalide'),
	reserved: z.enum(['true', 'false'])
});

export async function reserveCatAction({ request, locals }: RequestEvent) {
	const user = locals.user;
	if (!user) return fail(401, { success: false, error: 'Non connecté' });
	const parsed = schema.safeParse(Object.fromEntries(await request.formData()));
	if (!parsed.success) return fail(400, { success: false, error: 'Chat invalide' });
	const { catId } = parsed.data;
	const reserved = parsed.data.reserved === 'true';

	if (!(await canManageCat(user, catId))) {
		return fail(403, { success: false, error: "Vous n'avez pas le droit de réserver ce chat" });
	}

	// Réserver : seulement un chat adoptable ; retirer : toujours possible
	const updated = await prisma.cat.updateMany({
		where: reserved ? { id: catId, status: { in: [...ADOPTABLE_STATUSES] } } : { id: catId },
		data: reserved
			? { reservedAt: new Date(), reservedById: user.id }
			: { reservedAt: null, reservedById: null }
	});
	if (updated.count === 0) {
		return fail(409, { success: false, error: "Ce chat n'est plus adoptable" });
	}
	return {
		success: true,
		message: reserved ? 'Chat réservé : le site affiche « Réservé »' : 'Réservation retirée'
	};
}
