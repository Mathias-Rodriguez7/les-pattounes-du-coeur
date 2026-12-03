import { describe, expect, it } from 'vitest';
import { fitWithin, renameForType, PHOTO_MAX_SIDE, PHOTO_PURPOSES } from './compress';

describe('fitWithin', () => {
	it('réduit une photo de téléphone paysage à 1600 px de large', () => {
		expect(fitWithin(4032, 3024, PHOTO_MAX_SIDE)).toEqual({ width: 1600, height: 1200 });
	});

	it('réduit une photo portrait par sa hauteur', () => {
		expect(fitWithin(3024, 4032, PHOTO_MAX_SIDE)).toEqual({ width: 1200, height: 1600 });
	});

	it("n'agrandit jamais une petite image", () => {
		expect(fitWithin(800, 600, PHOTO_MAX_SIDE)).toEqual({ width: 800, height: 600 });
	});
});

describe('renameForType', () => {
	it("remplace l'extension selon le format produit", () => {
		expect(renameForType('IMG_1234.JPG', 'image/webp')).toBe('IMG_1234.webp');
		expect(renameForType('chat.png', 'image/jpeg')).toBe('chat.jpg');
	});

	it('ne change que la dernière extension', () => {
		expect(renameForType('mimi.au.soleil.jpeg', 'image/webp')).toBe('mimi.au.soleil.webp');
	});

	it('ajoute une extension à un nom qui n’en a pas', () => {
		expect(renameForType('photo', 'image/webp')).toBe('photo.webp');
		expect(renameForType('.cache', 'image/webp')).toBe('.cache.webp');
	});
});

describe('PHOTO_PURPOSES', () => {
	it('réduit les photos, jamais les documents', () => {
		expect(PHOTO_PURPOSES.has('catGallery')).toBe(true);
		expect(PHOTO_PURPOSES.has('news')).toBe(true);
		expect(PHOTO_PURPOSES.has('catDocument')).toBe(false);
		expect(PHOTO_PURPOSES.has('careDocument')).toBe(false);
		expect(PHOTO_PURPOSES.has('infoDocument')).toBe(false);
	});
});
