import { describe, expect, it } from 'vitest';
import { addCspSources, originOf, securityHeaders, storageOrigins } from './headers.ts';

describe('securityHeaders', () => {
	it('pose HSTS seulement en HTTPS', () => {
		expect(securityHeaders({ https: true })['Strict-Transport-Security']).toBe('max-age=31536000');
		expect(securityHeaders({ https: false })['Strict-Transport-Security']).toBeUndefined();
	});

	it('garde la géolocalisation pour le site lui-même', () => {
		expect(securityHeaders({ https: false })['Permissions-Policy']).toContain('geolocation=(self)');
	});
});

describe('addCspSources', () => {
	const policy = "default-src 'self'; img-src 'self' data:; script-src 'self' 'nonce-abc'";

	it('ajoute les sources aux directives demandées seulement', () => {
		expect(addCspSources(policy, ['img-src'], ['https://media.ex'])).toBe(
			"default-src 'self'; img-src 'self' data: https://media.ex; script-src 'self' 'nonce-abc'"
		);
	});

	it('ne crée pas une directive absente', () => {
		expect(addCspSources(policy, ['media-src'], ['https://media.ex'])).toBe(policy);
	});

	it('ne double pas une source déjà là', () => {
		expect(addCspSources(policy, ['img-src'], ['data:'])).toBe(policy);
	});

	it('laisse la politique telle quelle sans source', () => {
		expect(addCspSources(policy, ['img-src'], [])).toBe(policy);
	});
});

describe('storageOrigins', () => {
	it('en local (path style) : une seule origine pour les URLs signées', () => {
		expect(
			storageOrigins({
				publicBaseUrl: 'http://localhost:9000/pattounes-public',
				signedEndpoint: 'http://localhost:9000',
				forcePathStyle: true,
				buckets: ['pattounes-public', 'pattounes-private']
			})
		).toEqual(['http://localhost:9000']);
	});

	it('chez R2 (virtual-hosted) : le bucket est dans le domaine', () => {
		expect(
			storageOrigins({
				publicBaseUrl: 'https://media.exemple.fr',
				signedEndpoint: 'https://abc.r2.cloudflarestorage.com',
				forcePathStyle: false,
				buckets: ['pub', 'priv']
			})
		).toEqual([
			'https://media.exemple.fr',
			'https://pub.abc.r2.cloudflarestorage.com',
			'https://priv.abc.r2.cloudflarestorage.com'
		]);
	});

	it('ignore une adresse vide ou invalide', () => {
		expect(
			storageOrigins({ publicBaseUrl: 'pas une url', forcePathStyle: true, buckets: [] })
		).toEqual([]);
	});
});

describe('originOf', () => {
	it('garde seulement l’origine', () => {
		expect(originOf('https://stats.exemple.fr/script.js')).toBe('https://stats.exemple.fr');
	});

	it('vide ou invalide : null', () => {
		expect(originOf('')).toBeNull();
		expect(originOf('pas une url')).toBeNull();
	});
});
