import { z } from 'zod';

/**
 * Booléen venu d'un formulaire HTML : un input envoie toujours du TEXTE.
 * ⚠️ z.coerce.boolean() ne convient pas : Boolean('false') vaut true (chaîne non vide).
 * On accepte donc un vrai booléen (JSON) ou les textes qu'un formulaire peut envoyer.
 */
export const booleanField = () =>
	z
		.union([z.boolean(), z.enum(['true', 'false', 'on', 'off', ''])])
		.transform((v) => v === true || v === 'true' || v === 'on')
		.optional();

/**
 * Champ email normalisé : espaces retirés + minuscules, puis validation.
 * Garantit que tous les emails sont stockés et comparés de la même façon.
 */
export const emailField = (message = 'Email invalide') =>
	z.string().trim().toLowerCase().pipe(z.email(message));

/** Un numéro français : 0612345678 ou +33612345678 (une fois les séparateurs retirés) */
export const PHONE_PATTERN = /^(\+33|0)[1-9](\d{2}){4}$/;

/**
 * Champ téléphone : accepte les espaces, points, tirets et parenthèses qu'on tape naturellement
 * (« 06 12 34 56 78 », « 06.12.34.56.78 »), les retire, puis vérifie le numéro.
 * Le numéro est donc toujours enregistré sans séparateurs.
 */
export const phoneField = (message = 'Numéro de téléphone invalide') =>
	z
		.string()
		.trim()
		.transform((value) => value.replace(/[\s.\-()]/g, ''))
		.pipe(z.string().regex(PHONE_PATTERN, message));
