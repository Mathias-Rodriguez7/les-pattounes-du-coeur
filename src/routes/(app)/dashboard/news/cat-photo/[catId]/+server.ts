import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { z } from 'zod';
import prisma from '#lib/server/prisma.ts';
import { readPublicFile } from '#lib/server/storage.ts';
import { canManageNews } from '#lib/permissions/news.ts';

// La photo principale d'un chat, servie par le site lui-même (même origine) : le navigateur
// peut alors la dessiner dans un <canvas> pour fabriquer les visuels des réseaux sociaux.
// (Une image venue d'un autre domaine « salit » le canvas, qui refuse ensuite d'exporter.)
export const GET: RequestHandler = async ({ params, locals }) => {
	if (!locals.user || !canManageNews(locals.user.role)) error(403, 'Non autorisé');
	if (!z.string().uuid().safeParse(params.catId).success) error(404, 'Chat introuvable');

	const media = await prisma.mediaCat.findFirst({
		where: { catId: params.catId, file: { type: 'IMAGE', isPrivate: false } },
		orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
		select: { file: { select: { storageKey: true } } }
	});
	if (!media) error(404, 'Pas de photo');

	let file;
	try {
		file = await readPublicFile(media.file.storageKey);
	} catch {
		error(502, 'Photo indisponible');
	}

	return new Response(file.body, {
		headers: {
			'content-type': file.contentType,
			'cache-control': 'private, max-age=3600'
		}
	});
};
