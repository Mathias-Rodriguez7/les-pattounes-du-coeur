import type { Outdoor } from '@prisma/client';

// =====================================================================
// L'extérieur, du plus petit au plus grand : aucun, balcon ou terrasse, jardin.
// Le même pour une FA (ce qu'elle a) et pour un chat (ce dont il a besoin).
// Les libellés : HOST_OUTDOOR (constants/host.ts) et CAT_OUTDOOR_NEED (constants/cat.ts).
// =====================================================================

/** Dans l'ordre : c'est aussi l'ordre des choix dans les formulaires */
export const OUTDOOR_VALUES = ['NONE', 'TERRACE', 'GARDEN'] as const satisfies readonly Outdoor[];

export function isOutdoor(value: unknown): value is Outdoor {
	return typeof value === 'string' && (OUTDOOR_VALUES as readonly string[]).includes(value);
}

/**
 * Une FA convient-elle au besoin d'un chat ? Un jardin convient à qui a besoin d'une terrasse,
 * pas l'inverse. Besoin non renseigné (null) : on ne peut pas dire non.
 */
export function outdoorFits(hostOutdoor: Outdoor, catNeed: Outdoor | null | undefined): boolean {
	if (!catNeed) return true;
	return OUTDOOR_VALUES.indexOf(hostOutdoor) >= OUTDOOR_VALUES.indexOf(catNeed);
}

/**
 * L'ancienne case « Extérieur » (oui / non) et sa description → l'extérieur.
 * « jardin » dans la description : un jardin ; sinon le plus petit extérieur (on ne promet pas
 * un jardin qu'on n'a pas vu). Même règle que la migration 20261231100000_outdoor.
 */
export function outdoorFromDescription(
	outside: boolean,
	description: string | null | undefined
): Outdoor {
	if (!outside) return 'NONE';
	return /jardin/i.test(description ?? '') ? 'GARDEN' : 'TERRACE';
}
