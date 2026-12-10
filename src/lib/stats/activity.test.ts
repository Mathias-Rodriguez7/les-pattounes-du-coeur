import { describe, expect, it } from 'vitest';
import { ACTIVITY_MONTHS, activityTotals, monthlyActivity } from './activity';

const now = new Date(2026, 11, 10); // décembre 2026

describe('monthlyActivity', () => {
	it('donne 36 mois, du plus ancien au mois en cours, mois vides compris', () => {
		const months = monthlyActivity({ cats: [], adoptions: [], sterilizations: [] }, now);
		expect(months).toHaveLength(ACTIVITY_MONTHS);
		expect(months[0].date.getFullYear()).toBe(2024);
		expect(months[0].date.getMonth()).toBe(0); // janvier 2024
		expect(months.at(-1)?.date.getMonth()).toBe(11); // décembre 2026
		expect(activityTotals(months)).toEqual({ cats: 0, adoptions: 0, sterilizations: 0 });
	});

	it('range chaque événement dans son mois et ignore ceux hors période', () => {
		const months = monthlyActivity(
			{
				cats: [new Date(2026, 11, 2), new Date(2026, 11, 28), new Date(2023, 5, 1)],
				adoptions: [new Date(2026, 10, 15)],
				sterilizations: [new Date(2024, 0, 31)]
			},
			now
		);
		expect(months.at(-1)?.cats).toBe(2);
		expect(months.at(-2)?.adoptions).toBe(1);
		expect(months[0].sterilizations).toBe(1);
		expect(activityTotals(months)).toEqual({ cats: 2, adoptions: 1, sterilizations: 1 });
	});
});
