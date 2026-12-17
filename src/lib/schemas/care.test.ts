import { describe, expect, it } from 'vitest';
import { createCareSchema } from './care.ts';

const visit = {
	catId: '7e3f636c-f2e5-4729-ae70-8e5895b805e1',
	date: '2026-12-17',
	reason: 'Primo-vaccination'
};

describe('createCareSchema (une visite, un ou plusieurs soins)', () => {
	it('accepte plusieurs soins, sans doublon', () => {
		const result = createCareSchema.parse({
			...visit,
			types: ['VACCINE', 'DEWORMING', 'VACCINE']
		});
		expect(result.types).toEqual(['VACCINE', 'DEWORMING']);
	});

	it('exige au moins un soin', () => {
		const result = createCareSchema.safeParse({ ...visit, types: [] });
		expect(result.success).toBe(false);
	});

	it('refuse un type inconnu', () => {
		expect(createCareSchema.safeParse({ ...visit, types: ['MASSAGE'] }).success).toBe(false);
	});
});
