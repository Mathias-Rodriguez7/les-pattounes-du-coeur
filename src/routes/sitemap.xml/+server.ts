import { catParam } from '#lib/cats/catParam.ts';
// Le plan du site : pages publiques, chats à adopter et actus (le lien que l'on partage).
import prisma from '#lib/server/prisma.ts';
import { PUBLIC_PAGES } from '#lib/navigation/publicNav.ts';
import { buildSitemap, type SitemapEntry } from '#lib/seo/sitemap.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ url }) => {
	const [cats, news] = await Promise.all([
		prisma.cat.findMany({
			where: { isVisible: true, status: 'AVAILABLE' },
			select: { id: true, catNumber: true, updatedAt: true }
		}),
		prisma.news.findMany({ select: { id: true, updatedAt: true } })
	]);

	const entries: SitemapEntry[] = [
		{ path: '' },
		...Object.values(PUBLIC_PAGES).map((page) => ({ path: page.path })),
		{ path: 'mentions-legales' },
		{ path: 'confidentialite' },
		...cats.map((cat) => ({ path: `adoptions/chat?cat=${catParam(cat)}`, lastmod: cat.updatedAt })),
		...news.map((item) => ({ path: `association/news?news=${item.id}`, lastmod: item.updatedAt }))
	];

	return new Response(buildSitemap(url.origin, entries), {
		headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'max-age=3600' }
	});
};
