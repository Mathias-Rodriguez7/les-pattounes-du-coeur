import { describe, expect, it } from 'vitest';
import { placementHasDates, placementHasEndDate } from './placement.ts';

describe('dates des placements', () => {
	it('classique et relais ont une date de début', () => {
		expect(placementHasDates('LONG')).toBe(true);
		expect(placementHasDates('SHORT')).toBe(true);
		expect(placementHasDates('PROPOSAL')).toBe(false);
	});

	it('seul un relais a une date de fin prévue (signalement n°16)', () => {
		expect(placementHasEndDate('SHORT')).toBe(true);
		expect(placementHasEndDate('LONG')).toBe(false);
		expect(placementHasEndDate('TRANSFER')).toBe(false);
	});
});
