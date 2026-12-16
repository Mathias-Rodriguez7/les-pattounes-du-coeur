import { describe, expect, it } from 'vitest';
import { buildSitemap } from './sitemap.ts';

describe('buildSitemap', () => {
	it('adresses complètes, dates au format AAAA-MM-JJ', () => {
		const xml = buildSitemap('https://exemple.fr/', [
			{ path: '' },
			{ path: 'adoptions/chat?cat=abc&x=1', lastmod: new Date('2026-12-16T10:00:00Z') }
		]);
		expect(xml).toContain('<loc>https://exemple.fr/</loc>');
		// Le & est échappé (XML)
		expect(xml).toContain(
			'<loc>https://exemple.fr/adoptions/chat?cat=abc&amp;x=1</loc><lastmod>2026-12-16</lastmod>'
		);
		expect(xml.startsWith('<?xml')).toBe(true);
	});
});
