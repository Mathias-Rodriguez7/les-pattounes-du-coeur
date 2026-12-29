import { describe, expect, it } from 'vitest';
import { dateToDay, dayToDate, isTrialOver, trialEndFrom } from './dates.ts';

const day = (d: Date) => dateToDay(d);

describe('la date d’une adoption', () => {
	it('lit et écrit un jour sans décalage de fuseau', () => {
		expect(day(dayToDate('2026-03-01'))).toBe('2026-03-01');
	});
	it('la période d’essai part de la date d’adoption', () => {
		expect(day(trialEndFrom('2026-03-10', 1))).toBe('2026-04-10');
		expect(day(trialEndFrom('2026-11-15', 2))).toBe('2027-01-15');
	});
	it('un 31 janvier + 1 mois donne le dernier jour de février', () => {
		expect(day(trialEndFrom('2026-01-31', 1))).toBe('2026-02-28');
		expect(day(trialEndFrom('2028-01-31', 1))).toBe('2028-02-29');
	});
	it('sait si l’essai est déjà fini (adoption saisie après coup)', () => {
		expect(isTrialOver('2026-01-10', 6, '2026-12-29')).toBe(true);
		expect(isTrialOver('2026-12-01', 1, '2026-12-29')).toBe(false);
		expect(isTrialOver('2026-11-29', 1, '2026-12-29')).toBe(true);
	});
});
