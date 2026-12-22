import { error } from '@sveltejs/kit';
import { requireUser } from '#lib/server/permissions/roles.ts';
import { guideFor } from '#lib/guide/content.ts';
import type { PageServerLoad } from './$types';

// Un thème du guide : ceux du rôle de la personne (les admins voient tout)
export const load: PageServerLoad = async ({ locals, params }) => {
	const themes = guideFor(requireUser(locals).role);
	const index = themes.findIndex((theme) => theme.id === params.theme);
	if (index === -1) error(404, 'Cette page du guide n’existe pas');
	return {
		themes: themes.map(({ id, title, icon, sections }) => ({
			id,
			title,
			icon,
			sections: sections.map(({ id, title }) => ({ id, title }))
		})),
		theme: themes[index],
		previous: themes[index - 1]
			? { id: themes[index - 1].id, title: themes[index - 1].title }
			: null,
		next: themes[index + 1] ? { id: themes[index + 1].id, title: themes[index + 1].title } : null
	};
};
