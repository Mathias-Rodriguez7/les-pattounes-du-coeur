// src/lib/server/organigramme/actions.ts
import { BUREAU_EDIT_MESSAGE, canChangeRoles } from '#lib/volunteers/adminRole.ts';
import { fail, type RequestEvent } from '@sveltejs/kit';
import prisma from '#lib/server/prisma.ts';
import { hasAdminRole } from '#lib/server/permissions/roles.ts';
import { zodFieldErrors } from '#lib/utils/zodErrors.ts';
import {
	BUREAU_FIELDS,
	bureauSchema,
	dutySchema,
	idSchema,
	moveSchema,
	poleSchema
} from '#lib/schemas/organigramme.ts';
import { moveBand } from '#lib/organigramme/order.ts';

// Les modifications de l'organigramme et de la vue Fonctionnement : réservées à l'admin.

const notAdmin = () => fail(403, { success: false, error: 'Action réservée à l’admin' });
const readForm = async (request: Request) => Object.fromEntries(await request.formData());
/** Des personnes choisies ont disparu entre-temps (compte supprimé) : message clair, pas de 500 */
async function missingVolunteers(ids: string[]) {
	const unique = [...new Set(ids)];
	if (!unique.length) return false;
	const found = await prisma.volunteer.count({ where: { id: { in: unique } } });
	return found !== unique.length;
}
const GONE = () =>
	fail(400, {
		success: false,
		error: 'Une des personnes choisies n’a plus de compte. Rechargez la page et recommencez.'
	});

/** Le pôle ou la carte a été supprimé entre-temps (Prisma P2025) */
const isNotFound = (error: unknown) =>
	typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2025';
const GONE_ITEM = () =>
	fail(404, {
		success: false,
		error: 'Cet élément a été supprimé entre-temps. Rechargez la page.'
	});

const invalid = (error: Parameters<typeof zodFieldErrors>[0]) =>
	fail(400, {
		success: false,
		error: error.issues[0]?.message ?? 'Erreur de validation',
		errors: zodFieldErrors(error)
	});

/** Le bureau : une personne par fonction (ou personne) */
export async function saveBureauAction({ request, locals }: RequestEvent) {
	if (!hasAdminRole(locals.user)) return notAdmin();
	// Le bureau : l'admin seulement, pas la co-admin (signalement n°6)
	if (!canChangeRoles(locals.user?.role)) {
		return fail(403, { success: false, error: BUREAU_EDIT_MESSAGE });
	}
	const parsed = bureauSchema.safeParse(await readForm(request));
	if (!parsed.success) return invalid(parsed.error);
	if (await missingVolunteers(BUREAU_FIELDS.flatMap((role) => parsed.data[role] ?? []))) {
		return GONE();
	}

	await prisma.$transaction([
		prisma.volunteer.updateMany({
			where: { bureauRole: { not: null } },
			data: { bureauRole: null }
		}),
		...BUREAU_FIELDS.flatMap((role) => {
			const id = parsed.data[role];
			return id ? [prisma.volunteer.update({ where: { id }, data: { bureauRole: role } })] : [];
		})
	]);
	return { success: true, message: 'Bureau enregistré' };
}

/** Créer ou modifier un pôle, avec la liste complète de ses membres */
export async function savePoleAction({ request, locals }: RequestEvent) {
	if (!hasAdminRole(locals.user)) return notAdmin();
	const parsed = poleSchema.safeParse(await readForm(request));
	if (!parsed.success) return invalid(parsed.error);

	const { poleId, members, ...data } = parsed.data;
	// Une personne n'apparaît qu'une fois dans un pôle
	const unique = [...new Map(members.map((m) => [m.volunteerId, m])).values()];
	if (await missingVolunteers(unique.map((m) => m.volunteerId))) return GONE();

	try {
		await prisma.$transaction(async (tx) => {
			const pole = poleId
				? await tx.pole.update({ where: { id: poleId }, data })
				: await tx.pole.create({
						data: { ...data, order: await tx.pole.count() }
					});
			await tx.poleMember.deleteMany({ where: { poleId: pole.id } });
			if (unique.length) {
				await tx.poleMember.createMany({
					data: unique.map((m) => ({
						poleId: pole.id,
						volunteerId: m.volunteerId,
						isLead: m.isLead,
						fonction: m.isLead ? null : m.fonction || null
					}))
				});
			}
		});
	} catch (error) {
		if (isNotFound(error)) return GONE_ITEM();
		throw error;
	}
	return { success: true, message: poleId ? `${data.name} enregistré` : `${data.name} créé` };
}

export async function deletePoleAction({ request, locals }: RequestEvent) {
	if (!hasAdminRole(locals.user)) return notAdmin();
	const parsed = idSchema.safeParse(await readForm(request));
	if (!parsed.success) return invalid(parsed.error);

	// Les membres partent avec (cascade) ; les cartes du parcours perdent leur pôle
	const deleted = await prisma.pole.deleteMany({ where: { id: parsed.data.id } });
	if (!deleted.count) return fail(404, { success: false, error: 'Pôle introuvable' });
	return { success: true, message: 'Pôle supprimé' };
}

/** Échange la place d'un élément avec son voisin (pôles, ou cartes d'une même section) */
async function swapOrder<T extends { id: string; order: number }>(
	list: T[],
	id: string,
	direction: 'up' | 'down',
	save: (id: string, order: number) => Promise<unknown>
) {
	const index = list.findIndex((item) => item.id === id);
	const otherIndex = direction === 'up' ? index - 1 : index + 1;
	if (index < 0 || otherIndex < 0 || otherIndex >= list.length) return;
	// Les ordres sont renumérotés 0, 1, 2… pour ne jamais avoir deux fois le même
	const reordered = [...list];
	reordered[index] = list[otherIndex];
	reordered[otherIndex] = list[index];
	await Promise.all(reordered.map((item, i) => (item.order === i ? null : save(item.id, i))));
}

export async function movePoleAction({ request, locals }: RequestEvent) {
	if (!hasAdminRole(locals.user)) return notAdmin();
	const parsed = moveSchema.safeParse(await readForm(request));
	if (!parsed.success) return invalid(parsed.error);

	const poles = await prisma.pole.findMany({
		orderBy: [{ order: 'asc' }, { name: 'asc' }],
		select: { id: true, order: true }
	});
	await swapOrder(poles, parsed.data.id, parsed.data.direction, (id, order) =>
		prisma.pole.update({ where: { id }, data: { order } })
	);
	return { success: true, message: 'Ordre modifié' };
}

/** Créer ou modifier une carte de la vue Fonctionnement */
export async function saveDutyAction({ request, locals }: RequestEvent) {
	if (!hasAdminRole(locals.user)) return notAdmin();
	const parsed = dutySchema.safeParse(await readForm(request));
	if (!parsed.success) return invalid(parsed.error);

	const { dutyId, people, section, ...fields } = parsed.data;
	// Chaque section ne garde que ses champs
	const data = {
		...fields,
		actor: section === 'STEP' ? fields.actor : null,
		targetStepId: section === 'ENTRY' ? fields.targetStepId : null,
		items: section === 'ENTRY' ? [] : fields.items
	};
	const peopleIds = [...new Set(people)];
	if (await missingVolunteers(peopleIds)) return GONE();

	try {
		await prisma.$transaction(async (tx) => {
			const duty = dutyId
				? await tx.orgDuty.update({ where: { id: dutyId }, data })
				: await tx.orgDuty.create({
						data: { ...data, section, order: await tx.orgDuty.count({ where: { section } }) }
					});
			await tx.orgDutyPerson.deleteMany({ where: { dutyId: duty.id } });
			if (peopleIds.length) {
				await tx.orgDutyPerson.createMany({
					data: peopleIds.map((volunteerId) => ({ dutyId: duty.id, volunteerId }))
				});
			}
		});
	} catch (error) {
		if (isNotFound(error)) return GONE_ITEM();
		throw error;
	}
	return { success: true, message: dutyId ? 'Carte enregistrée' : 'Carte ajoutée' };
}

export async function deleteDutyAction({ request, locals }: RequestEvent) {
	if (!hasAdminRole(locals.user)) return notAdmin();
	const parsed = idSchema.safeParse(await readForm(request));
	if (!parsed.success) return invalid(parsed.error);

	const deleted = await prisma.orgDuty.deleteMany({ where: { id: parsed.data.id } });
	if (!deleted.count) return fail(404, { success: false, error: 'Carte introuvable' });
	return { success: true, message: 'Carte supprimée' };
}

export async function moveDutyAction({ request, locals }: RequestEvent) {
	if (!hasAdminRole(locals.user)) return notAdmin();
	const parsed = moveSchema.safeParse(await readForm(request));
	if (!parsed.success) return invalid(parsed.error);

	const duty = await prisma.orgDuty.findUnique({
		where: { id: parsed.data.id },
		select: { section: true }
	});
	if (!duty) return fail(404, { success: false, error: 'Carte introuvable' });
	const list = await prisma.orgDuty.findMany({
		where: { section: duty.section },
		orderBy: { order: 'asc' },
		select: { id: true, order: true }
	});
	await swapOrder(list, parsed.data.id, parsed.data.direction, (id, order) =>
		prisma.orgDuty.update({ where: { id }, data: { order } })
	);
	return { success: true, message: 'Ordre modifié' };
}

/** Avancer ou reculer un bloc entier du parcours (toutes les étapes voisines du même pôle) */
export async function moveBandAction({ request, locals }: RequestEvent) {
	if (!hasAdminRole(locals.user)) return notAdmin();
	const parsed = moveSchema.safeParse(await readForm(request));
	if (!parsed.success) return invalid(parsed.error);

	const steps = await prisma.orgDuty.findMany({
		where: { section: 'STEP' },
		orderBy: { order: 'asc' },
		select: { id: true, order: true, poleId: true }
	});
	type Row = { id: string; order: number; poleId: string | null };
	const reordered = moveBand<Row>(steps, parsed.data.id, parsed.data.direction);
	await prisma.$transaction(
		reordered.flatMap((step, i) =>
			step.order === i
				? []
				: [prisma.orgDuty.update({ where: { id: step.id }, data: { order: i } })]
		)
	);
	return { success: true, message: 'Bloc déplacé' };
}
