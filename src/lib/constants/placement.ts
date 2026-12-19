import type { PlacementStatus, PlacementType } from '@prisma/client';
import { isInCareStatus } from './cat.ts';

// Un placement a un TYPE (classique ou relais), choisi dès la proposition, et une ÉTAPE qui avance :
// proposé → en transfert → en place ⇄ en pause → terminé (ou refusé)

export const PLACEMENT_TYPE_LABELS: Record<PlacementType, string> = {
	LONG: 'Classique',
	SHORT: 'Relais'
};

export const PLACEMENT_TYPE_OPTIONS = Object.entries(PLACEMENT_TYPE_LABELS).map(
	([value, label]) => ({ value, label })
);

type PlacementColors = {
	border: string;
	bg: string;
	dot: string;
	text: string;
	badge: string;
};

// Couleurs par type (classes Tailwind complètes)
export const PLACEMENT_TYPE_COLORS: Record<PlacementType, PlacementColors> = {
	LONG: {
		border: 'border-emerald-500',
		bg: 'bg-emerald-100',
		dot: 'bg-emerald-500',
		text: 'text-emerald-700',
		badge: 'bg-emerald-100 text-emerald-800'
	},
	SHORT: {
		border: 'border-amber-500',
		bg: 'bg-amber-100',
		dot: 'bg-amber-500',
		text: 'text-amber-700',
		badge: 'bg-amber-100 text-amber-800'
	}
};

/** La bordure et le fond d'un placement selon son type */
export function getPlacementTypeClass(type: PlacementType): string {
	const c = PLACEMENT_TYPE_COLORS[type];
	return `${c.border} ${c.bg}`;
}

/** Les étapes : leur nom et la couleur de leur badge */
export const PLACEMENT_STATUS: Record<PlacementStatus, { label: string; badge: string }> = {
	PROPOSED: { label: 'Proposé', badge: 'bg-violet-100 text-violet-800' },
	TRANSFER: { label: 'En transfert', badge: 'bg-sky-100 text-sky-800' },
	ACTIVE: { label: 'En place', badge: 'bg-green-100 text-green-800' },
	PAUSED: { label: 'En pause', badge: 'bg-gray-200 text-gray-800' },
	ENDED: { label: 'Terminé', badge: 'bg-gray-100 text-gray-700' },
	REFUSED: { label: 'Refusé', badge: 'bg-red-100 text-red-800' }
};

/** Le chat est chez la FA (placement valide, en cours ou en pause) */
export const IN_HOME_STATUSES = ['ACTIVE', 'PAUSED'] as const satisfies readonly PlacementStatus[];

/** Un placement pas encore fini : proposé, en transfert, en place ou en pause */
export const OPEN_PLACEMENT_STATUSES = [
	'PROPOSED',
	'TRANSFER',
	'ACTIVE',
	'PAUSED'
] as const satisfies readonly PlacementStatus[];

/** Un placement fini : terminé ou refusé (l'historique) */
export const CLOSED_PLACEMENT_STATUSES = [
	'ENDED',
	'REFUSED'
] as const satisfies readonly PlacementStatus[];

export function isInHome(status: string): boolean {
	return (IN_HOME_STATUSES as readonly string[]).includes(status);
}

export function isOpenPlacement(status: string): boolean {
	return (OPEN_PLACEMENT_STATUSES as readonly string[]).includes(status);
}

/**
 * Seul un relais a une date de fin prévue (signalement n°16). Un placement classique se termine
 * par une adoption ou un autre placement : sa fin est posée à ce moment-là, automatiquement
 */
export function placementHasEndDate(type: string | null | undefined): boolean {
	return type === 'SHORT';
}

/** Les dates d'un placement n'ont de sens qu'une fois le chat arrivé (en place, en pause, fini) */
export function placementHasDates(status: string | null | undefined): boolean {
	return status === 'ACTIVE' || status === 'PAUSED' || status === 'ENDED';
}

// ---------------------------------------------------------------------
// Le filtre « Placement » de la page Chats (admins ; signalements n°18 et 19)
// ---------------------------------------------------------------------

/** Les choix du filtre, dans l'ordre de la liste */
export const CAT_PLACEMENT_FILTERS = [
	{ value: 'IN_CARE', label: 'Pris en charge par l’asso' },
	{ value: 'IN_HOME', label: 'Placés en FA' },
	{ value: 'TRANSFER', label: 'En attente de transfert' },
	{ value: 'PROPOSED', label: 'Propositions en attente' },
	{ value: 'NO_HOME', label: 'Sans FA' }
] as const;

export type CatPlacementFilter = (typeof CAT_PLACEMENT_FILTERS)[number]['value'];

/**
 * Le chat correspond-il au filtre ?
 * Toujours parmi les chats pris en charge (disponibles ou en sociabilisation) :
 * - Pris en charge : tous, placés ou non
 * - Placés en FA : chez une FA (en place, ou en pause)
 * - En attente de transfert : une FA a accepté, le chat n'est pas encore chez elle
 * - Propositions en attente : proposé à au moins une FA qui n'a pas encore répondu
 * - Sans FA : ni chez une FA ni en transfert (propositions comprises)
 */
export function matchesPlacementFilter(
	cat: { status: string; placements: { status: string }[] },
	filter: CatPlacementFilter
): boolean {
	// Un chat adopté ou décédé n'est dans aucun de ces cas, même si un vieux placement est resté
	// ouvert : les nombres des choix restent cohérents (pris en charge = placés + transfert + sans FA)
	if (!isInCareStatus(cat.status)) return false;
	const has = (status: string) => cat.placements.some((p) => p.status === status);
	const inHome = cat.placements.some((p) => isInHome(p.status));
	switch (filter) {
		case 'IN_CARE':
			return true;
		case 'IN_HOME':
			return inHome;
		case 'TRANSFER':
			return has('TRANSFER');
		case 'PROPOSED':
			return has('PROPOSED');
		case 'NO_HOME':
			return !inHome && !has('TRANSFER');
	}
}
