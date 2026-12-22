import { resolve } from '$app/paths';
import type { TaskLink } from '#lib/tasks/tasks.ts';
import type { TaskRule } from '#lib/constants/tasks.ts';
import { taskSection } from '#lib/tasks/catTaskMode.ts';
import { ENTITY_PAGES, ENTITY_PARAM } from './entityPages.ts';

/** Le paramètre de la rubrique de la fiche où se fait la tâche (?bloc=cat-soins) */
export const BLOCK_PARAM = 'bloc';

/**
 * Le lien d'une tâche : la page de sa fiche, panneau ouvert (?id=…).
 * Une demande que la bénévole ne suit pas elle-même s'ouvre dans « Toutes les demandes ».
 * Un chat : la fiche s'ouvre directement sur la rubrique de la tâche, encadrée (?bloc=…).
 */
export function taskHref(link: TaskLink, isAdmin = false, rule?: TaskRule) {
	const id = encodeURIComponent(link.id);
	if (link.kind === 'form') {
		return link.allForms || isAdmin
			? resolve(`dashboard/forms?${ENTITY_PARAM}=${id}&scope=all`)
			: resolve(`dashboard/forms?${ENTITY_PARAM}=${id}`);
	}
	const block = link.kind === 'cat' && rule ? taskSection(rule) : null;
	const blockQuery = block ? `&${BLOCK_PARAM}=${block}` : '';
	return resolve(`${ENTITY_PAGES[link.kind]}?${ENTITY_PARAM}=${id}${blockQuery}`);
}
