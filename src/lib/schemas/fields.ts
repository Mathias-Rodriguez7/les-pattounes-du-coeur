import { z } from 'zod';
import { isOutdoor, OUTDOOR_VALUES } from '#lib/hosts/outdoor.ts';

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
 * Oui / Non / Non renseigné (compatibilités d'un chat) : 'yes' → true, 'no' → false,
 * 'unknown' ou vide → null. Absent (undefined) : non modifié. Accepte aussi les booléens.
 */
export const triStateField = () =>
	z.preprocess((value) => {
		if (value === undefined) return undefined;
		if (value === true || value === 'yes' || value === 'true' || value === 'on') return true;
		if (value === false || value === 'no' || value === 'false') return false;
		return null;
	}, z.boolean().nullable().optional());

/**
 * Le besoin d'extérieur d'un chat : 'NONE' / 'TERRACE' / 'GARDEN', ou 'unknown' (vide) = « Non
 * renseigné » (null). Champ absent : pas de changement (modification partielle)
 */
export const outdoorNeedField = () =>
	z.preprocess(
		(value) => (value === undefined ? undefined : isOutdoor(value) ? value : null),
		z.enum(OUTDOOR_VALUES).nullable().optional()
	);

/** Les messages d'un champ vide : « obligatoire » passe avant « invalide » */
export const REQUIRED_EMAIL = 'L’email est obligatoire';
export const REQUIRED_PHONE = 'Le téléphone est obligatoire';
export const REQUIRED_POSTAL_CODE = 'Le code postal est obligatoire';

/**
 * Champ email normalisé : espaces retirés + minuscules, puis validation.
 * Garantit que tous les emails sont stockés et comparés de la même façon.
 */
export const emailField = (message = 'Email invalide') =>
	// Vide : « obligatoire » (avant : « Email invalide », trompeur sur un champ pas encore rempli)
	z.string().trim().toLowerCase().min(1, REQUIRED_EMAIL).pipe(z.email(message));

/** Code postal français : 5 chiffres. Vide : « obligatoire », mal écrit : « invalide » */
export const postalCodeField = (message = 'Code postal invalide (5 chiffres)') =>
	z
		.string()
		.trim()
		.min(1, REQUIRED_POSTAL_CODE)
		.regex(/^\d{5}$/, message);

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
		.min(1, REQUIRED_PHONE)
		.transform((value) => value.replace(/[\s.\-()]/g, ''))
		.pipe(z.string().regex(PHONE_PATTERN, message));
