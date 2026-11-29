// src/lib/server/news/queries.ts
import type { Prisma } from '@prisma/client';
import { catListSelect } from '#lib/types/cat.ts';
import { getPublicUrl } from '#lib/server/storage.ts';
import type { NewsFull } from '#lib/types/news.ts';

/** Ce que charge une news, dans le dashboard comme sur le site public */
export const newsListSelect = {
	id: true,
	title: true,
	content: true,
	type: true,
	createdAt: true,
	cats: { select: { cat: { select: catListSelect } } },
	// Jamais l'id ni isPrivate : seulement de quoi construire l'adresse et la carte
	media: { select: { storageKey: true, mimeType: true, sizeBytes: true, originalName: true } }
} satisfies Prisma.NewsSelect;

/** Le dashboard : en plus, où la news a été partagée (le site public n'en a pas besoin) */
export const newsDashboardSelect = {
	...newsListSelect,
	facebookSharedAt: true,
	instagramSharedAt: true,
	tiktokSharedAt: true,
	petAlertSharedAt: true,
	saintBernardSharedAt: true,
	secondeChanceSharedAt: true
} satisfies Prisma.NewsSelect;

type NewsRow = Prisma.NewsGetPayload<{ select: typeof newsListSelect }> & {
	facebookSharedAt?: Date | null;
	instagramSharedAt?: Date | null;
	tiktokSharedAt?: Date | null;
	petAlertSharedAt?: Date | null;
	saintBernardSharedAt?: Date | null;
	secondeChanceSharedAt?: Date | null;
};

/** Une carte de news (accueil) : pas de chats, pas de document */
export const newsCardSelect = {
	id: true,
	title: true,
	type: true,
	content: true,
	createdAt: true
} satisfies Prisma.NewsSelect;

/** Ligne de la base → objet prêt pour la page (la storageKey ne part pas au navigateur) */
export function toNewsFull({ media, cats, ...news }: NewsRow): NewsFull {
	return {
		...news,
		cats: cats.map((nc) => nc.cat),
		mediaFile: media
			? {
					url: getPublicUrl(media.storageKey),
					mimeType: media.mimeType,
					sizeBytes: media.sizeBytes,
					name: media.originalName
				}
			: null
	};
}
