// src/lib/organigramme/order.ts

// Déplacer un bloc entier du parcours : les étapes voisines du même pôle forment un bloc
// (comme stepBands). Fonction pure : testée dans order.test.ts.

type Step = { id: string; poleId: string | null };

/** Les étapes regroupées en blocs (étapes voisines avec le même pôle) */
export function groupBands<T extends Step>(steps: T[]): T[][] {
	const bands: T[][] = [];
	for (const step of steps) {
		const last = bands.at(-1);
		if (last && last[0].poleId === step.poleId) last.push(step);
		else bands.push([step]);
	}
	return bands;
}

/**
 * Le nouvel ordre des étapes quand on avance (up) ou recule (down) le bloc qui contient `id`.
 * Si deux blocs du même pôle se retrouvent côte à côte, ils n'en font plus qu'un : c'est voulu
 * (ex : ranger une étape « Pôle SOS » ajoutée à la fin avec les autres).
 */
export function moveBand<T extends Step>(steps: T[], id: string, direction: 'up' | 'down'): T[] {
	const bands = groupBands(steps);
	const index = bands.findIndex((band) => band.some((step) => step.id === id));
	const other = direction === 'up' ? index - 1 : index + 1;
	if (index < 0 || other < 0 || other >= bands.length) return steps;
	[bands[index], bands[other]] = [bands[other], bands[index]];
	return bands.flat();
}
