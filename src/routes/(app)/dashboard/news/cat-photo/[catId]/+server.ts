import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { z } from 'zod';
import prisma from '#lib/server/prisma.ts';
import { getPublicUrl } from '#lib/server/storage.ts';
import { canManageNews } from '#lib/permissions/news.ts';

// La photo principale d'un chat, servie par le site lui-même (même origine) : le navigateur
// peut alors la dessiner dans un <canvas> pour fabriquer les visuels des réseaux sociaux.
// (Une image venue d'un autre domaine « salit » le canvas, qui refuse ensuite d'exporter.)
export const GET: RequestHandler = async ({ params, locals }) => {
	if (!locals.user || !canManageNews(locals.user.role)) error(403, 'Non autorisé');
	if (!z.string().uuid().safeParse(params.catId).success) error(404, 'Chat introuvable');

	const media = await prisma.mediaCat.findFirst({
		where: { catId: params.catId, file: { type: 'IMAGE' } },
		orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
		select: { file: { select: { storageKey: true } } }
	});
	if (!media) error(404, 'Pas de photo');

	const response = await fetch(getPublicUrl(media.file.storageKey));
	if (!response.ok || !response.body) error(502, 'Photo indisponible');

	return new Response(response.body, {
		headers: {
			'content-type': response.headers.get('content-type') ?? 'image/jpeg',
			'cache-control': 'private, max-age=3600'
		}
	});
};
