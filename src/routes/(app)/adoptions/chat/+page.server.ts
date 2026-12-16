import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import prisma from '#lib/server/prisma.ts';
import { catPublicSelect } from '#lib/types/cat.ts';
import { catParam, isCatParam } from '#lib/cats/catParam.ts';

export const load: PageServerLoad = async ({ url }) => {
	const catId = url.searchParams.get('cat');

	const cats = await prisma.cat.findMany({
		where: { isVisible: true, status: 'AVAILABLE' },
		select: catPublicSelect,
		orderBy: { createdAt: 'desc' }
	});

	// Un ancien lien (?cat=<identifiant>) : redirigé vers l'adresse avec le numéro du chat, la seule
	// que retiennent les moteurs de recherche et les aperçus de partage
	const shared = cats.find((cat) => isCatParam(cat, catId));
	if (shared && catId !== catParam(shared)) {
		const next = new URL(url);
		next.searchParams.set('cat', catParam(shared));
		redirect(301, `${next.pathname}${next.search}`);
	}

	return {
		cats,
		selectedCatId: catId
	};
};
