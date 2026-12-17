import { describe, expect, it } from 'vitest';
import { isInHome, isOpenPlacement, placementHasDates, placementHasEndDate } from './placement.ts';

describe('étapes des placements', () => {
	it('le chat est chez la FA : en place ou en pause', () => {
		expect(isInHome('ACTIVE')).toBe(true);
		expect(isInHome('PAUSED')).toBe(true);
		expect(isInHome('TRANSFER')).toBe(false);
		expect(isInHome('PROPOSED')).toBe(false);
	});

	it('un placement ouvert : pas terminé ni refusé', () => {
		expect(isOpenPlacement('PROPOSED')).toBe(true);
		expect(isOpenPlacement('TRANSFER')).toBe(true);
		expect(isOpenPlacement('ENDED')).toBe(false);
		expect(isOpenPlacement('REFUSED')).toBe(false);
	});

	it('des dates seulement une fois le chat arrivé', () => {
		expect(placementHasDates('ACTIVE')).toBe(true);
		expect(placementHasDates('PROPOSED')).toBe(false);
	});

	it('seul un relais a une date de fin prévue (signalement n°16)', () => {
		expect(placementHasEndDate('SHORT')).toBe(true);
		expect(placementHasEndDate('LONG')).toBe(false);
	});
});
