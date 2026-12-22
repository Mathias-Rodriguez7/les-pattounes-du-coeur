import { describe, expect, it } from 'vitest';
import { adoptionFee } from './fees.ts';

const now = new Date('2026-12-22T12:00:00Z');

describe('adoptionFee', () => {
	it('un chaton de moins de 6 mois : 100 €', () => {
		expect(adoptionFee('2026-08-01', now)?.amount).toBe(100);
	});
	it('6 mois pile et plus : 150 €', () => {
		expect(adoptionFee('2026-06-22T00:00:00Z', now)?.amount).toBe(150);
		expect(adoptionFee('2020-01-01', now)?.amount).toBe(150);
	});
	it('date de naissance inconnue : pas de montant', () => {
		expect(adoptionFee(null, now)).toBeNull();
	});
});
