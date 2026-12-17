import type { PlacementStatus, PlacementType } from '@prisma/client';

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
