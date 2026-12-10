import type { PageServerLoad } from './$types';
import prisma from '#lib/server/prisma.ts';
import { catListSelect } from '#lib/types/cat.ts';
import { newsCardSelect } from '#lib/server/news/queries.ts';
import { getPublicActivity } from '#lib/server/stats/activity.ts';

export const load: PageServerLoad = async () => {
	// News avec les cats associés - limité à 4
	const news = await prisma.news.findMany({
		take: 4,
		select: newsCardSelect,
		orderBy: { createdAt: 'desc' }
	});

	// Cats visibles - limité à 4
	const cats = await prisma.cat.findMany({
		take: 4,
		// Même règle que la liste /adoptions/chat : disponibles (réservés compris, avec leur badge).
		// Avant : tous les chats publiés, adoptés compris (Filou, introuvable ensuite : review frontend)
		where: { isVisible: true, status: 'AVAILABLE' },
		select: catListSelect,
		orderBy: { createdAt: 'desc' }
	});

	// Le graphique « Suivi des chats » : les vrais chiffres des 36 derniers mois
	const activity = await getPublicActivity();

	return {
		news,
		cats,
		activity
	};
};
