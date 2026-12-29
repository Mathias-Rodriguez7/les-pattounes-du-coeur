import { describe, expect, it } from 'vitest';
import { placeLabel, districtOf, isMontpellier } from './districts';

describe('placeLabel', () => {
	it('le quartier à Montpellier, la ville ailleurs (en italique)', () => {
		expect(placeLabel({ city: 'Montpellier', district: 'MOSSON' })).toEqual({
			label: 'Mosson',
			isCity: false
		});
		expect(placeLabel({ city: 'Lattes', district: null })).toEqual({
			label: 'Lattes',
			isCity: true
		});
		expect(placeLabel({ city: 'Montpellier', district: null })).toEqual({
			label: 'Montpellier',
			isCity: true
		});
		expect(placeLabel({})).toEqual({ label: '—', isCity: false });
	});
});

describe('le quartier n’existe qu’à Montpellier', () => {
	it('reconnaît Montpellier sans tenir compte des majuscules', () => {
		expect(isMontpellier(' montpellier ')).toBe(true);
		expect(isMontpellier('Lattes')).toBe(false);
		expect(isMontpellier(null)).toBe(false);
	});
	it('n’affiche le quartier qu’à Montpellier (ou sans ville, pour un SOS)', () => {
		expect(districtOf({ city: 'Montpellier', district: 'MOSSON' })).toBe('Mosson');
		expect(districtOf({ city: 'Lattes', district: 'MOSSON' })).toBeNull();
		expect(districtOf({ city: null, district: 'CEVENNES' })).toBe('Cévennes');
		expect(districtOf({ city: 'Montpellier', district: null })).toBeNull();
	});
});
