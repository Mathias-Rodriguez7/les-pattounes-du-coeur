// robots.txt : ce que les moteurs de recherche ont le droit de parcourir.
// Site final (SITE_INDEXABLE=true) : tout le site public, avec le plan du site.
// Site de test et local : rien du tout.
import { SITE_INDEXABLE } from '$app/env/private';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ url }) => {
	const body = SITE_INDEXABLE
		? [
				'User-agent: *',
				'Disallow: /dashboard',
				'Disallow: /login',
				'Disallow: /inscription',
				'Disallow: /reset-password',
				'Disallow: /forgot-password',
				'Disallow: /api/',
				'',
				`Sitemap: ${url.origin}/sitemap.xml`
			].join('\n')
		: ['User-agent: *', 'Disallow: /'].join('\n');

	return new Response(`${body}\n`, {
		headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'max-age=3600' }
	});
};
