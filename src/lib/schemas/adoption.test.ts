import { describe, expect, it } from 'vitest';
import { createAdoptionSchema } from './adoption';

// Un formulaire envoyé tel quel : des textes, et '' pour un champ laissé vide
const base = {
	firstName: 'Léa',
	lastName: 'Martin',
	email: 'lea.martin@example.com',
	phone: '0612345678',
	address: '12 rue de la Paix',
	city: 'Montpellier',
	postalCode: '34000',
	catId: '7f3c2a10-5b4e-4d8a-9c1f-2e6b8a0d4c11',
	adoptedAt: '2026-01-15'
};

describe('createAdoptionSchema : champs facultatifs laissés vides (signalement n°32)', () => {
	it('accepte une date de naissance et un quartier vides', () => {
		const result = createAdoptionSchema.safeParse({ ...base, birthDate: '', district: '' });
		expect(result.success).toBe(true);
		expect(result.data?.birthDate).toBeNull();
		expect(result.data?.district).toBeNull();
	});

	it('accepte ces champs absents', () => {
		expect(createAdoptionSchema.safeParse(base).success).toBe(true);
	});

	it('refuse toujours un quartier qui n’existe pas', () => {
		expect(createAdoptionSchema.safeParse({ ...base, district: 'NULLE_PART' }).success).toBe(false);
	});
});
