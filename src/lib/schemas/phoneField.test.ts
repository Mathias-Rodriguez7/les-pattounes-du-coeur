import { describe, expect, it } from 'vitest';
import {
	emailField,
	phoneField,
	postalCodeField,
	triStateField,
	REQUIRED_EMAIL,
	REQUIRED_PHONE,
	REQUIRED_POSTAL_CODE
} from './fields';

describe('phoneField', () => {
	const phone = phoneField();

	it('accepte les séparateurs qu’on tape naturellement, et les retire', () => {
		expect(phone.parse('06 12 34 56 78')).toBe('0612345678');
		expect(phone.parse('06.12.34.56.78')).toBe('0612345678');
		expect(phone.parse(' 06-12-34-56-78 ')).toBe('0612345678');
		expect(phone.parse('+33 6 12 34 56 78')).toBe('+33612345678');
		expect(phone.parse('0612345678')).toBe('0612345678');
	});

	it('refuse un numéro incomplet ou étranger', () => {
		expect(phone.safeParse('06 12 34 56').success).toBe(false);
		expect(phone.safeParse('00 12 34 56 78').success).toBe(false);
		expect(phone.safeParse('+44 20 7946 0958').success).toBe(false);
		expect(phone.safeParse('').success).toBe(false);
	});

	it('facultatif : vide ou absent reste possible', () => {
		const optional = phoneField().optional().nullable();
		expect(optional.parse(undefined)).toBeUndefined();
		expect(optional.parse(null)).toBeNull();
	});
});

// Un champ vide dit « obligatoire », un champ mal rempli dit « invalide » (review frontend)
const firstMessage = (result: { success: boolean; error?: { issues: { message: string }[] } }) =>
	result.success ? null : result.error?.issues[0]?.message;

describe('messages des champs vides', () => {
	it('email : obligatoire puis invalide', () => {
		expect(firstMessage(emailField().safeParse(''))).toBe(REQUIRED_EMAIL);
		expect(firstMessage(emailField().safeParse('jean@'))).toBe('Email invalide');
	});

	it('téléphone : obligatoire puis invalide', () => {
		expect(firstMessage(phoneField().safeParse('  '))).toBe(REQUIRED_PHONE);
		expect(firstMessage(phoneField().safeParse('06 12'))).toBe('Numéro de téléphone invalide');
	});

	it('code postal : obligatoire puis invalide', () => {
		expect(firstMessage(postalCodeField().safeParse(''))).toBe(REQUIRED_POSTAL_CODE);
		expect(firstMessage(postalCodeField().safeParse('3400'))).toBe(
			'Code postal invalide (5 chiffres)'
		);
		expect(postalCodeField().parse(' 34000 ')).toBe('34000');
	});
});

describe('triStateField (compatibilités : Oui / Non / Non renseigné)', () => {
	const tri = triStateField();
	it('lit les choix du formulaire et les booléens', () => {
		expect(tri.parse('yes')).toBe(true);
		expect(tri.parse('no')).toBe(false);
		expect(tri.parse('unknown')).toBeNull();
		expect(tri.parse(null)).toBeNull();
		expect(tri.parse(false)).toBe(false);
	});
	it('absent : non modifié', () => {
		expect(tri.parse(undefined)).toBeUndefined();
	});
});
