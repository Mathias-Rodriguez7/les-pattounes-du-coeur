import { describe, expect, it } from 'vitest';
import { createCatSchema, updateCatSchema } from './cat.ts';

// Ce qu'envoie le formulaire « Créer un nouveau chat » quand on ne remplit que le numéro
const minimal = {
	catNumber: 'C2611078',
	name: null,
	sex: 'UNKNOWN',
	birthDate: null,
	status: 'AVAILABLE',
	isVisible: false,
	color: null,
	hairLength: null,
	origin: null,
	vaccinate: null,
	chipId: null,
	description: null
};

describe('createCatSchema', () => {
	it('accepte un chat avec seulement le numéro de suivi (listes laissées vides)', () => {
		const result = createCatSchema.safeParse(minimal);
		expect(result.success).toBe(true);
		expect(result.data?.hairLength).toBeNull();
		expect(result.data?.vaccinate).toBeNull();
	});

	it('accepte les valeurs choisies dans les listes', () => {
		const result = createCatSchema.safeParse({ ...minimal, hairLength: 'LONG', vaccinate: 'YES' });
		expect(result.success).toBe(true);
	});

	it('refuse une valeur inconnue', () => {
		const result = createCatSchema.safeParse({ ...minimal, hairLength: 'XXL' });
		expect(result.success).toBe(false);
	});

	it('exige toujours le numéro de suivi, au bon format', () => {
		expect(createCatSchema.safeParse({ ...minimal, catNumber: '' }).success).toBe(false);
		expect(createCatSchema.safeParse({ ...minimal, catNumber: 'C2613001' }).success).toBe(false);
	});
});

describe('updateCatSchema', () => {
	it('accepte de vider la longueur de poil et la vaccination', () => {
		const result = updateCatSchema.safeParse({
			catNumber: 'C2611078',
			hairLength: null,
			vaccinate: null
		});
		expect(result.success).toBe(true);
	});
});
