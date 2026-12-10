import { describe, expect, it } from 'vitest';
import { autofillFor, NOT_MY_ADDRESS } from './autofill';

describe('autofillFor', () => {
	it('formulaire « personne » : contact et adresse postale', () => {
		expect(autofillFor('firstName', 'person')).toBe('given-name');
		expect(autofillFor('phone', 'person')).toBe('tel');
		expect(autofillFor('postalCode', 'person')).toBe('postal-code');
	});

	it('formulaire « contact » : jamais l’adresse (celle du chat, pas de la personne)', () => {
		expect(autofillFor('email', 'contact')).toBe('email');
		// Une valeur inconnue de Chrome : il ne propose plus le domicile (vu sur le formulaire SOS)
		expect(autofillFor('address', 'contact')).toBe(NOT_MY_ADDRESS);
		expect(autofillFor('city', 'contact')).toBe(NOT_MY_ADDRESS);
	});

	it('hors formulaire public, ou champ inconnu : rien', () => {
		expect(autofillFor('firstName', undefined)).toBeUndefined();
		expect(autofillFor('catName', 'person')).toBeUndefined();
	});
});
