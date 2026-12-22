import type { TaskRule } from '#lib/constants/tasks.ts';

// La page Chats : la rubrique de la fiche où se fait chaque tâche (les ids de CatPanel),
// pour y descendre quand on l'ouvre : depuis la vue d'ensemble « À faire », ou depuis une tâche
// du dashboard (lien ?bloc=…, voir taskHref)

const SECTIONS: Partial<Record<TaskRule, string>> = {
	C1: 'cat-placements',
	C2: 'cat-placements',
	C3: 'cat-benevoles',
	C8: 'cat-placements',
	C9: 'cat-placements',
	C10: 'cat-profil',
	A1: 'cat-suivi',
	A2: 'cat-suivi',
	C4: 'cat-profil',
	C5: 'cat-publication',
	C7: 'cat-publication',
	// Visible depuis longtemps sans demande : revoir sa description, ses photos
	C6: 'cat-profil',
	V1: 'cat-soins',
	V2: 'cat-soins',
	V4: 'cat-soins',
	V5: 'cat-soins'
};

/** La rubrique de la fiche à ouvrir pour une tâche (null : le haut de la fiche) */
export function taskSection(rule: TaskRule): string | null {
	return SECTIONS[rule] ?? null;
}

/**
 * Amène une rubrique de la fiche à l'écran et l'encadre un moment (le temps de la repérer).
 * Rubrique absente (chat libre…) : rien ne bouge.
 */
export function focusSection(id: string | null) {
	if (!id) return;
	const element = document.getElementById(id);
	if (!element) return;
	const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	element.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
	element.dataset.taskFocus = '';
	setTimeout(() => delete element.dataset.taskFocus, 2500);
}
