import { describe, expect, it } from 'vitest';
import { statusAtCreation } from './babyStatus.ts';

const NOW = new Date('2026-12-19T12:00:00Z');
const daysAgo = (days: number) => new Date(NOW.getTime() - days * 24 * 60 * 60 * 1000);

describe('statut « Bébé » à la création (signalement n°11)', () => {
	it('moins de 2 mois : Bébé', () => {
		expect(statusAtCreation('AVAILABLE', daysAgo(30), NOW)).toBe('BABY');
		expect(statusAtCreation('SOCIALIZE', daysAgo(50), NOW)).toBe('BABY');
	});

	it('2 mois et plus, ou âge inconnu : le statut choisi', () => {
		expect(statusAtCreation('AVAILABLE', daysAgo(70), NOW)).toBe('AVAILABLE');
		expect(statusAtCreation('AVAILABLE', null, NOW)).toBe('AVAILABLE');
	});

	it('un autre statut choisi (en soins, FALD…) reste', () => {
		expect(statusAtCreation('MEDICAL', daysAgo(30), NOW)).toBe('MEDICAL');
	});
});
