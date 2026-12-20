import { describe, expect, it } from 'vitest';
import {
	ASK_ASSOCIATION,
	BEFORE_ADOPTION,
	BY_ADOPTER,
	NOT_DONE,
	ageInFullMonths,
	publicHealth
} from './publicHealth.ts';

const NOW = new Date('2026-12-20T12:00:00Z');
const nothingDone = {
	isSterilize: false,
	isAlreadySterilized: false,
	isIdentify: false,
	isDeworming: false,
	isFivTest: false
};
const line = (lines: ReturnType<typeof publicHealth>, key: string) =>
	lines.find((l) => l.key === key)!;

describe('âge en mois révolus', () => {
	it('le jour du mois compte', () => {
		expect(ageInFullMonths(new Date('2026-06-21T12:00:00Z'), NOW)).toBe(5);
		expect(ageInFullMonths(new Date('2026-06-20T12:00:00Z'), NOW)).toBe(6);
	});
});

describe('santé affichée sur le site public', () => {
	it('identification et vermifuge : faits avant l’adoption, jamais « Non »', () => {
		const lines = publicHealth({ ...nothingDone, birthDate: new Date('2025-01-01') }, NOW);
		expect(line(lines, 'identified')).toMatchObject({ done: false, note: BEFORE_ADOPTION });
		expect(line(lines, 'dewormed')).toMatchObject({ done: false, note: BEFORE_ADOPTION });
	});

	it('stérilisation : 6 mois et plus, faite avant l’adoption ; chaton, par l’adoptant', () => {
		const adult = publicHealth(
			{ ...nothingDone, birthDate: new Date('2026-06-20T12:00:00Z') },
			NOW
		);
		expect(line(adult, 'sterilized').note).toBe(BEFORE_ADOPTION);
		const kitten = publicHealth({ ...nothingDone, birthDate: new Date('2026-09-01') }, NOW);
		expect(line(kitten, 'sterilized').note).toBe(BY_ADOPTER);
		const unknown = publicHealth({ ...nothingDone, birthDate: null }, NOW);
		expect(line(unknown, 'sterilized').note).toBe(ASK_ASSOCIATION);
	});

	it('test FIV/FeLV : pas automatique', () => {
		const lines = publicHealth({ ...nothingDone, birthDate: null }, NOW);
		expect(line(lines, 'fivTest')).toMatchObject({ done: false, note: NOT_DONE });
	});

	it('fait : coche, sans note (stérilisé avant l’arrivée compris)', () => {
		const lines = publicHealth(
			{
				birthDate: new Date('2026-09-01'),
				isSterilize: false,
				isAlreadySterilized: true,
				isIdentify: true,
				isDeworming: true,
				isFivTest: true
			},
			NOW
		);
		expect(lines.every((l) => l.done && l.note === undefined)).toBe(true);
	});
});
