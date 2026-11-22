import { resolve } from '$app/paths';
import type { TaskLink } from '#lib/tasks/tasks.ts';
import { ENTITY_PAGES, ENTITY_PARAM } from './entityPages.ts';

/**
 * Le lien d'une tâche : la page de sa fiche, panneau ouvert (?id=…).
 * Une demande que la bénévole ne suit pas elle-même s'ouvre dans « Toutes les demandes ».
 */
export function taskHref(link: TaskLink, isAdmin: boolean) {
	const id = encodeURIComponent(link.id);
	if (link.kind === 'form') {
		return link.allForms || isAdmin
			? resolve(`dashboard/forms?${ENTITY_PARAM}=${id}&scope=all`)
			: resolve(`dashboard/forms?${ENTITY_PARAM}=${id}`);
	}
	return resolve(`${ENTITY_PAGES[link.kind]}?${ENTITY_PARAM}=${id}`);
}
