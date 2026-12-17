import { error } from '@sveltejs/kit';
import { z } from 'zod';
import type { RequestHandler } from './$types';
import prisma from '#lib/server/prisma.ts';
import { createDownloadUrl, getPublicUrl } from '#lib/server/storage.ts';
import { canManageCat } from '#lib/server/permissions/cat.ts';
import { hasAdminRole } from '#lib/server/permissions/roles.ts';
import type { AppUser } from '#lib/types/user.ts';

type MediaOwner = {
	isPrivate: boolean;
	catDocument: { catId: string } | null;
	careDocument: { care: { catId: string } } | null;
	infoDocument: { id: string } | null;
};

/**
 * Qui peut ouvrir ce fichier ?
 * - document ou soin d'un chat (contrat d'adoption, ordonnance…) : celles qui gèrent ce chat
 *   (admin : tous ; les autres : leurs chats), comme pour voir sa fiche ;
 * - document d'information : toutes les bénévoles ;
 * - fichier public (photo, PDF d'une actu) : déjà visible sur le site, toutes ;
 * - fichier privé sans propriétaire connu : admin seulement.
 * Refusé = 404 (comme s'il n'existait pas : on ne confirme pas qu'un document existe)
 */
async function canOpenMedia(user: AppUser, media: MediaOwner): Promise<boolean> {
	const catId = media.catDocument?.catId ?? media.careDocument?.care.catId;
	if (catId) return canManageCat(user, catId);
	if (media.infoDocument || !media.isPrivate) return true;
	return hasAdminRole(user);
}

const idSchema = z.string().uuid();

export const GET: RequestHandler = async ({ params, locals, url }) => {
	if (!locals.user) error(401, 'Vous devez être connecté');

	// 2. Un id mal formé ne doit pas aller jusqu'à la base
	if (!idSchema.safeParse(params.id).success) error(404, 'Document introuvable');

	// 3. Le document existe-t-il ? Et à quoi appartient-il (pour savoir qui peut l'ouvrir) ?
	const media = await prisma.media.findUnique({
		where: { id: params.id },
		select: {
			storageKey: true,
			isPrivate: true,
			originalName: true,
			catDocument: { select: { catId: true } },
			careDocument: { select: { care: { select: { catId: true } } } },
			infoDocument: { select: { id: true } }
		}
	});
	if (!media) error(404, 'Document introuvable');

	// 4. A-t-elle le droit de l'ouvrir ? Les mêmes droits que pour voir la fiche du chat
	if (!(await canOpenMedia(locals.user, media))) error(404, 'Document introuvable');

	// 5. Fichier public : pas besoin de signature
	const location = media.isPrivate
		? await createDownloadUrl(media.storageKey, {
				fileName: media.originalName,
				download: url.searchParams.get('download') === '1'
			})
		: getPublicUrl(media.storageKey);

	// 6. Redirection vers le fichier
	return new Response(null, {
		status: 302,
		headers: {
			Location: location,
			// Une URL signée expire : ni le navigateur ni un proxy ne doivent garder cette redirection
			'Cache-Control': 'private, no-store'
		}
	});
};
