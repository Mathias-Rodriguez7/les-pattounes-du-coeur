// Le plan du site (sitemap.xml) : la liste des pages publiques à proposer aux moteurs de recherche.
// Fonction pure (testée) : la route ne fait que lui passer les chats et les actus.

export type SitemapEntry = { path: string; lastmod?: Date };

const escapeXml = (text: string) =>
	text
		.replaceAll('&', '&amp;')
		.replaceAll('<', '&lt;')
		.replaceAll('>', '&gt;')
		.replaceAll('"', '&quot;')
		.replaceAll("'", '&apos;');

export function buildSitemap(origin: string, entries: SitemapEntry[]): string {
	const base = origin.replace(/\/$/, '');
	const urls = entries.map((entry) => {
		const loc = `<loc>${escapeXml(`${base}/${entry.path.replace(/^\//, '')}`)}</loc>`;
		const lastmod = entry.lastmod
			? `<lastmod>${entry.lastmod.toISOString().slice(0, 10)}</lastmod>`
			: '';
		return `<url>${loc}${lastmod}</url>`;
	});
	return [
		'<?xml version="1.0" encoding="UTF-8"?>',
		'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
		...urls,
		'</urlset>'
	].join('\n');
}
