import { describe, expect, it } from 'vitest';
import { CAT_MAX_YEARS, isWithinCatYears, yearsAgo, yearsAhead } from './dateLimits';

const today = new Date(2026, 11, 10, 15, 30); // 10/12/2026 15:30

describe('yearsAgo', () => {
	it('recule du nombre d’années, à minuit', () => {
		expect(yearsAgo(40, today)).toEqual(new Date(1986, 11, 10));
	});
});

describe('isWithinCatYears', () => {
	it('accepte une date récente, la limite exacte et une date vide', () => {
		expect(isWithinCatYears(new Date(2020, 0, 1), today)).toBe(true);
		expect(isWithinCatYears(yearsAgo(CAT_MAX_YEARS, today), today)).toBe(true);
		expect(isWithinCatYears(null, today)).toBe(true);
		expect(isWithinCatYears(undefined, today)).toBe(true);
	});

	it('refuse une date trop ancienne (le 31/12/1925 du signalement n°8)', () => {
		expect(isWithinCatYears(new Date(1925, 11, 31), today)).toBe(false);
		expect(isWithinCatYears(new Date(1986, 11, 9), today)).toBe(false);
	});
});

describe('yearsAhead', () => {
	it('le même jour, dans N ans, à minuit', () => {
		const date = yearsAhead(2, new Date(2026, 11, 17, 15, 30));
		expect(date).toEqual(new Date(2028, 11, 17));
	});
});
