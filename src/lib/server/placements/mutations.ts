import { fail, type RequestEvent } from '@sveltejs/kit';
import prisma from '#lib/server/prisma.ts';
import { hasAdminRole } from '#lib/server/permissions/roles.ts';
import {
	arrivePlacementSchema,
	editPlacementSchema,
	pausePlacementSchema,
	placementIdSchema,
	proposePlacementSchema
} from '#lib/schemas/placement.ts';
import { OPEN_PLACEMENT_STATUSES, placementHasEndDate } from '#lib/constants/placement.ts';
import { zodFieldErrors } from '#lib/utils/zodErrors.ts';
import type { PlacementStatus } from '@prisma/client';

// =====================================================================
// LES PLACEMENTS : un TYPE (classique / relais) et des ÉTAPES
//   proposé ──(la FA accepte)──▶ en transfert ──(le chat est arrivé)──▶ en place ⇄ en pause
//      └──(la FA refuse)──▶ refusé                                         └──▶ terminé
// Chaque étape a son action. Seules les admins font avancer un placement (retour des clientes).
// Les droits et l'étape actuelle sont relus en base à chaque fois.
// =====================================================================

type Event = Pick<RequestEvent, 'request' | 'locals'>;

async function readForm(request: Request) {
	return Object.fromEntries(await request.formData());
}

/** Aujourd'hui à minuit (heure locale), pour une colonne @db.Date */
function today() {
	const date = new Date();
	date.setHours(0, 0, 0, 0);
	return date;
}

/** « 2026-12-17 » (le DatePicker) → la bonne date en base */
const toDate = (day: string) => new Date(day);

const notAdmin = () =>
	fail(403, { success: false, error: 'Seules les admins font avancer un placement' });
const invalid = (error: Parameters<typeof zodFieldErrors>[0]) =>
	fail(400, { success: false, error: 'Données invalides', errors: zodFieldErrors(error) });
/** L'étape a changé entre-temps (deux clics, une autre admin) */
const wrongStep = () =>
	fail(409, {
		success: false,
		error: 'Ce placement a déjà changé d’étape : rechargez la page'
	});

/**
 * Fait passer UN placement d'une étape à une autre, seulement s'il est encore à l'étape attendue
 * (updateMany + count : deux clics en même temps, un seul passe)
 */
async function moveStep(
	placementId: string,
	from: PlacementStatus[],
	data: Parameters<typeof prisma.placement.updateMany>[0]['data']
) {
	const { count } = await prisma.placement.updateMany({
		where: { id: placementId, status: { in: from } },
		data
	});
	return count > 0;
}

// ---------------------------------------------------------------------
// Proposer le chat à une ou plusieurs FA
// ---------------------------------------------------------------------
export async function proposePlacementAction({ request, locals }: Event) {
	if (!hasAdminRole(locals.user)) return notAdmin();
	const formData = await request.formData();
	const parsed = proposePlacementSchema.safeParse({
		catId: formData.get('catId'),
		type: formData.get('type'),
		hostIds: formData.getAll('hostIds').map(String),
		replacesId: formData.get('replacesId') ?? null
	});
	if (!parsed.success) return invalid(parsed.error);
	const { catId, hostIds, replacesId } = parsed.data;

	const cat = await prisma.cat.count({ where: { id: catId } });
	if (!cat) return fail(404, { success: false, error: 'Chat introuvable' });

	// Un relais pendant une pause : le placement classique de CE chat, encore en pause
	if (replacesId) {
		const paused = await prisma.placement.count({
			where: { id: replacesId, catId, type: 'LONG', status: 'PAUSED' }
		});
		if (!paused) return wrongStep();
	}
	const type = replacesId ? 'SHORT' : parsed.data.type;

	// Une FA qui a déjà un placement en cours pour ce chat n'en reçoit pas un deuxième
	const already = await prisma.placement.findMany({
		where: { catId, hostId: { in: hostIds }, status: { in: [...OPEN_PLACEMENT_STATUSES] } },
		select: { hostId: true }
	});
	const skip = new Set(already.map((p) => p.hostId));
	const toCreate = [...new Set(hostIds)].filter((id) => !skip.has(id));
	if (toCreate.length === 0) {
		return fail(400, { success: false, error: 'Ce chat est déjà proposé à ces FA' });
	}

	await prisma.placement.createMany({
		data: toCreate.map((hostId) => ({
			catId,
			hostId,
			type,
			status: 'PROPOSED' as const,
			replacesId
		}))
	});
	const what = replacesId ? 'Relais proposé' : 'Chat proposé';
	return {
		success: true,
		message: toCreate.length > 1 ? `${what} à ${toCreate.length} FA` : `${what} à la FA`
	};
}

// ---------------------------------------------------------------------
// Proposé → en transfert (la FA accepte) ou refusé
// ---------------------------------------------------------------------
export async function acceptPlacementAction({ request, locals }: Event) {
	if (!hasAdminRole(locals.user)) return notAdmin();
	const parsed = placementIdSchema.safeParse(await readForm(request));
	if (!parsed.success) return invalid(parsed.error);
	if (!(await moveStep(parsed.data.placementId, ['PROPOSED'], { status: 'TRANSFER' }))) {
		return wrongStep();
	}
	return { success: true, message: 'La FA accepte : le chat est en transfert' };
}

export async function refusePlacementAction({ request, locals }: Event) {
	if (!hasAdminRole(locals.user)) return notAdmin();
	const parsed = placementIdSchema.safeParse(await readForm(request));
	if (!parsed.success) return invalid(parsed.error);
	const moved = await moveStep(parsed.data.placementId, ['PROPOSED'], {
		status: 'REFUSED',
		endDate: today()
	});
	if (!moved) return wrongStep();
	return { success: true, message: 'Proposition refusée' };
}

/** Le transfert n'a pas lieu : le placement est clos */
export async function cancelTransferAction({ request, locals }: Event) {
	if (!hasAdminRole(locals.user)) return notAdmin();
	const parsed = placementIdSchema.safeParse(await readForm(request));
	if (!parsed.success) return invalid(parsed.error);
	const moved = await moveStep(parsed.data.placementId, ['TRANSFER'], {
		status: 'ENDED',
		endDate: today()
	});
	if (!moved) return wrongStep();
	return { success: true, message: 'Transfert annulé' };
}

// ---------------------------------------------------------------------
// En transfert → en place : le chat est arrivé chez la FA
// Ses autres propositions et transferts sont clos. Un placement CLASSIQUE remplace aussi le
// placement où il était (il a changé de famille) ; un relais, lui, ne ferme rien d'autre.
// ---------------------------------------------------------------------
export async function arrivePlacementAction({ request, locals }: Event) {
	if (!hasAdminRole(locals.user)) return notAdmin();
	const parsed = arrivePlacementSchema.safeParse(await readForm(request));
	if (!parsed.success) return invalid(parsed.error);
	const { placementId, date } = parsed.data;
	const arrivedAt = toDate(date);

	const placement = await prisma.placement.findUnique({
		where: { id: placementId },
		select: {
			id: true,
			catId: true,
			type: true,
			status: true,
			// Un relais de pause : il se termine au retour prévu de la FA classique
			replaces: { select: { pauseEnd: true } }
		}
	});
	if (!placement || placement.status !== 'TRANSFER') return wrongStep();
	const plannedEnd = placement.replaces?.pauseEnd ?? null;

	const closed = await prisma.$transaction(async (tx) => {
		const moved = await tx.placement.updateMany({
			where: { id: placementId, status: 'TRANSFER' },
			data: {
				status: 'ACTIVE',
				startDate: arrivedAt,
				endDate: plannedEnd && plannedEnd >= arrivedAt ? plannedEnd : null
			}
		});
		if (moved.count === 0) return null;

		// Les autres propositions et transferts du chat : clos
		const others = await tx.placement.updateMany({
			where: {
				catId: placement.catId,
				id: { not: placementId },
				status: { in: ['PROPOSED', 'TRANSFER'] }
			},
			data: { status: 'ENDED', endDate: arrivedAt }
		});

		// Un classique : le chat quitte la famille où il était (classique ou relais)
		if (placement.type === 'LONG') {
			await tx.placement.updateMany({
				where: {
					catId: placement.catId,
					id: { not: placementId },
					status: { in: ['ACTIVE', 'PAUSED'] }
				},
				data: { status: 'ENDED', endDate: arrivedAt }
			});
		}
		return others.count;
	});
	if (closed === null) return wrongStep();

	return {
		success: true,
		message:
			closed > 0
				? `Placement validé. ${closed} autre${closed > 1 ? 's' : ''} proposition${closed > 1 ? 's' : ''} close${closed > 1 ? 's' : ''}`
				: 'Placement validé : le chat est chez la FA'
	};
}

// ---------------------------------------------------------------------
// En place ⇄ en pause (une FA classique s'absente). Le relais se propose ensuite à des FA,
// comme un placement (proposePlacementAction avec replacesId), et suit les mêmes étapes
// ---------------------------------------------------------------------
export async function pausePlacementAction({ request, locals }: Event) {
	if (!hasAdminRole(locals.user)) return notAdmin();
	const parsed = pausePlacementSchema.safeParse(await readForm(request));
	if (!parsed.success) return invalid(parsed.error);
	const { placementId, pauseStart, pauseEnd } = parsed.data;

	const placement = await prisma.placement.findUnique({
		where: { id: placementId },
		select: { type: true, status: true }
	});
	if (!placement || placement.status !== 'ACTIVE') return wrongStep();
	if (placement.type !== 'LONG') {
		return fail(400, { success: false, error: 'Seul un placement classique se met en pause' });
	}

	const moved = await moveStep(placementId, ['ACTIVE'], {
		status: 'PAUSED',
		pauseStart: toDate(pauseStart),
		pauseEnd: pauseEnd ? toDate(pauseEnd) : null
	});
	if (!moved) return wrongStep();
	return { success: true, message: 'Placement en pause' };
}

/** La FA reprend le chat : la pause s'arrête, et le relais qui la couvrait se termine */
export async function resumePlacementAction({ request, locals }: Event) {
	if (!hasAdminRole(locals.user)) return notAdmin();
	const parsed = placementIdSchema.safeParse(await readForm(request));
	if (!parsed.success) return invalid(parsed.error);
	const { placementId } = parsed.data;

	const done = await prisma.$transaction(async (tx) => {
		const moved = await tx.placement.updateMany({
			where: { id: placementId, status: 'PAUSED' },
			data: { status: 'ACTIVE', pauseStart: null, pauseEnd: null }
		});
		if (moved.count === 0) return false;
		await tx.placement.updateMany({
			where: { replacesId: placementId, status: { in: [...OPEN_PLACEMENT_STATUSES] } },
			data: { status: 'ENDED', endDate: today() }
		});
		return true;
	});
	if (!done) return wrongStep();
	return { success: true, message: 'Placement repris : le chat est revenu chez la FA' };
}

/** Terminer un placement en place ou en pause (le chat quitte la FA) */
export async function endPlacementAction({ request, locals }: Event) {
	if (!hasAdminRole(locals.user)) return notAdmin();
	const parsed = placementIdSchema.safeParse(await readForm(request));
	if (!parsed.success) return invalid(parsed.error);
	const moved = await moveStep(parsed.data.placementId, ['ACTIVE', 'PAUSED'], {
		status: 'ENDED',
		endDate: today(),
		pauseStart: null,
		pauseEnd: null
	});
	if (!moved) return wrongStep();
	return { success: true, message: 'Placement terminé' };
}

// ---------------------------------------------------------------------
// Corriger : le type (avant l'arrivée du chat), les dates (après)
// ---------------------------------------------------------------------
export async function editPlacementAction({ request, locals }: Event) {
	if (!hasAdminRole(locals.user)) return notAdmin();
	const parsed = editPlacementSchema.safeParse(await readForm(request));
	if (!parsed.success) return invalid(parsed.error);
	const { placementId, type, startDate, endDate } = parsed.data;

	const placement = await prisma.placement.findUnique({
		where: { id: placementId },
		select: { status: true, type: true, replacesId: true }
	});
	if (!placement) return fail(404, { success: false, error: 'Placement introuvable' });

	const beforeArrival = placement.status === 'PROPOSED' || placement.status === 'TRANSFER';
	// Le relais d'une pause reste un relais
	const finalType = beforeArrival && type && !placement.replacesId ? type : placement.type;
	await prisma.placement.update({
		where: { id: placementId },
		data: beforeArrival
			? { type: finalType }
			: {
					...(startDate && { startDate: toDate(startDate) }),
					// Une date de fin à saisir : seulement pour un relais (n°16)
					...(placementHasEndDate(finalType) && {
						endDate: endDate ? toDate(endDate) : null
					})
				}
	});
	return { success: true, message: 'Placement mis à jour' };
}

/** Supprimer un placement (une erreur de saisie), quelle que soit son étape */
export async function deletePlacementAction({ request, locals }: Event) {
	if (!hasAdminRole(locals.user)) return notAdmin();
	const parsed = placementIdSchema.safeParse(await readForm(request));
	if (!parsed.success) return invalid(parsed.error);
	try {
		await prisma.placement.delete({ where: { id: parsed.data.placementId } });
	} catch {
		return fail(404, { success: false, error: 'Placement introuvable (déjà supprimé ?)' });
	}
	return { success: true, message: 'Placement supprimé' };
}

// ---------------------------------------------------------------------
// Tous les jours (cron) : un relais dont la date de fin est passée se termine tout seul.
// La FA classique qu'il remplaçait reste en pause : une tâche rappelle de faire « Reprendre ».
// ---------------------------------------------------------------------
export async function endFinishedRelays() {
	const { count } = await prisma.placement.updateMany({
		where: { type: 'SHORT', status: 'ACTIVE', endDate: { lt: today() } },
		data: { status: 'ENDED' }
	});
	return count;
}
