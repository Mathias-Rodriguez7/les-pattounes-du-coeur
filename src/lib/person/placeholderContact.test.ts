import { describe, expect, it } from 'vitest';
import { PHONE_PATTERN } from '#lib/schemas/fields.ts';
import {
	isPlaceholderEmail,
	isPlaceholderPhone,
	missingContact,
	missingContactLabel,
	placeholderEmail,
	placeholderPhone,
	realEmail,
	realPhone
} from './placeholderContact.ts';

describe('coordonnées provisoires', () => {
	it('un email provisoire stable, sans accents', () => {
		expect(placeholderEmail('Dupont Marie-Hélène')).toBe(
			'fa-dupont-marie-helene@a-completer.invalid'
		);
		expect(placeholderEmail('Dupont Marie-Hélène')).toBe(placeholderEmail('Dupont Marie-Hélène'));
		expect(placeholderEmail('')).toBe('fa-sans-nom@a-completer.invalid');
	});
	it('un téléphone provisoire ne peut pas être un vrai numéro', () => {
		expect(placeholderPhone(12)).toBe('0000000012');
		expect(PHONE_PATTERN.test(placeholderPhone(12))).toBe(false);
		expect(isPlaceholderPhone('0000000012')).toBe(true);
		expect(isPlaceholderPhone('0612345678')).toBe(false);
	});
	it('reconnaît ce qui manque', () => {
		expect(isPlaceholderEmail('FA-X@A-COMPLETER.INVALID')).toBe(true);
		expect(isPlaceholderEmail('marie@exemple.fr')).toBe(false);
		expect(missingContact({ phone: '0000000001', email: 'marie@exemple.fr' })).toEqual(['phone']);
		expect(missingContact({ phone: '0612345678', email: placeholderEmail('x') })).toEqual([
			'email'
		]);
		expect(missingContactLabel(['phone', 'email'])).toBe('téléphone et email');
		expect(missingContact({ phone: '0612345678', email: 'marie@exemple.fr' })).toEqual([]);
	});
	it('n’affiche jamais une valeur provisoire', () => {
		expect(realPhone('0000000003')).toBeNull();
		expect(realPhone('0612345678')).toBe('0612345678');
		expect(realEmail(placeholderEmail('x'))).toBeNull();
		expect(realEmail('marie@exemple.fr')).toBe('marie@exemple.fr');
	});
});
