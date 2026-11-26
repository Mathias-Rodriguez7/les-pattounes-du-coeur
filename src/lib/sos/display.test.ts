import { describe, expect, it } from 'vitest';
import { autoSosTitle, formatDistance, nearbyDistance, reportersLabel, sosTitle } from './display';

const day = new Date('2026-11-12T10:00:00');

describe('SOS : affichage', () => {
	it('le titre : celui choisi, sinon l’adresse, sinon la date', () => {
		const place = { address: 'Rue de la Loge', city: 'Montpellier', reportedAt: day };
		expect(sosTitle(place)).toBe('Rue de la Loge, Montpellier');
		expect(sosTitle({ ...place, title: '  Chatons du parking  ' })).toBe('Chatons du parking');
		expect(sosTitle({ ...place, title: '   ' })).toBe('Rue de la Loge, Montpellier');
		expect(autoSosTitle({ reportedAt: day })).toBe('SOS du 12/11/2026');
	});

	it('les personnes qui signalent : la première, et combien d’autres', () => {
		expect(reportersLabel([{ firstName: 'Inès', lastName: 'bernard' }])).toBe('Inès B.');
		expect(
			reportersLabel([
				{ firstName: 'Inès', lastName: 'Bernard' },
				{ firstName: 'Karim', lastName: 'Lopez' }
			])
		).toBe('Inès B. +1');
		expect(reportersLabel([])).toBe('—');
	});

	it('les SOS proches : moins de 200 m, ou la même adresse sans GPS', () => {
		const a = { latitude: 43.6108, longitude: 3.8767 };
		const near = { latitude: 43.6111, longitude: 3.8767 }; // ~33 m
		const far = { latitude: 43.62, longitude: 3.8767 }; // ~1 km
		expect(nearbyDistance(a, near)).toBeGreaterThan(20);
		expect(nearbyDistance(a, near)).toBeLessThan(50);
		expect(nearbyDistance(a, far)).toBeNull();
		const noGps = { latitude: null, longitude: null };
		expect(
			nearbyDistance(
				{ ...noGps, address: 'Rue de la Loge', city: 'Montpellier' },
				{ ...noGps, address: 'rue de la loge ', city: 'MONTPELLIER' }
			)
		).toBe(0);
		expect(
			nearbyDistance({ ...noGps, address: 'Rue A' }, { ...noGps, address: 'Rue B' })
		).toBeNull();
	});

	it('la distance lisible', () => {
		expect(formatDistance(37)).toBe('40 m');
		expect(formatDistance(1234)).toBe('1,2 km');
	});
});
