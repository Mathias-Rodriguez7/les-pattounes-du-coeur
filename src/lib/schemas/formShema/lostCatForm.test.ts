import { describe, expect, it } from 'vitest';
import { lostCatFormSchema } from './lostCatForm';

const valid = {
	lostAt: '2026-11-20',
	description: 'Chat tigré gris, collier rouge, très peureux.',
	city: 'Montpellier',
	postalCode: '34000',
	firstName: 'Jean',
	lastName: 'Dupont',
	phone: '06 12 34 56 78',
	email: 'jean@example.com'
};

describe('lostCatFormSchema', () => {
	it('accepte un message complet (nom du chat et puce facultatifs)', () => {
		expect(lostCatFormSchema.safeParse(valid).success).toBe(true);
		expect(
			lostCatFormSchema.safeParse({ ...valid, catName: 'Mistigri', identification: '250269' })
				.success
		).toBe(true);
	});

	it('refuse sans date, avec une date future ou sans code postal', () => {
		expect(lostCatFormSchema.safeParse({ ...valid, lostAt: '' }).success).toBe(false);
		expect(lostCatFormSchema.safeParse({ ...valid, lostAt: '2999-01-01' }).success).toBe(false);
		expect(lostCatFormSchema.safeParse({ ...valid, postalCode: '' }).success).toBe(false);
	});

	it('refuse une description trop courte', () => {
		expect(lostCatFormSchema.safeParse({ ...valid, description: 'gris' }).success).toBe(false);
	});
});
