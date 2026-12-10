// Le remplissage automatique du navigateur (attribut autocomplete), pour les formulaires PUBLICS :
// un formulaire déclare son niveau une fois (setAutofill), et chaque InputField déduit
// son autocomplete de son nom (firstName → given-name…). Review frontend : aucun autocomplete.
//
// Pas dans l'outil de gestion : une admin qui saisit les coordonnées d'un adoptant
// ne doit pas se voir proposer les siennes.
import { getContext, setContext } from 'svelte';
import type { FullAutoFill } from 'svelte/elements';

/**
 * - contact : nom, email, téléphone (formulaire SOS, chat perdu, partenariat :
 *   l'adresse saisie y est celle du chat, pas celle de la personne)
 * - person : contact + adresse postale (adoption, bénévole, famille d'accueil)
 */
export type AutofillLevel = 'contact' | 'person';

const KEY = Symbol('autofill');

const CONTACT: Record<string, FullAutoFill> = {
	firstName: 'given-name',
	lastName: 'family-name',
	email: 'email',
	phone: 'tel',
	companyName: 'organization'
};

const ADDRESS: Record<string, FullAutoFill> = {
	address: 'street-address',
	city: 'address-level2',
	postalCode: 'postal-code'
};

/** À appeler dans le composant du formulaire (à l'initialisation) */
export function setAutofill(level: AutofillLevel) {
	setContext(KEY, level);
}

/** Le niveau du formulaire qui contient ce champ (à appeler à l'initialisation du champ) */
export function getAutofill(): AutofillLevel | undefined {
	return getContext<AutofillLevel | undefined>(KEY);
}

/**
 * Un lieu qui n'est PAS l'adresse de la personne (où se trouve le chat) : Chrome devinait
 * « adresse » d'après le nom du champ et proposait le domicile. « off » ne l'arrête pas pour
 * les adresses ; une valeur qu'il ne reconnaît pas, si : il ne remplit plus le champ.
 */
export const NOT_MY_ADDRESS = 'lieu-du-chat' as FullAutoFill;

/** L'autocomplete d'un champ, selon son nom et le niveau du formulaire */
export function autofillFor(
	name: string | undefined,
	level: AutofillLevel | undefined
): FullAutoFill | undefined {
	if (!name || !level) return undefined;
	if (CONTACT[name]) return CONTACT[name];
	if (!ADDRESS[name]) return undefined;
	return level === 'person' ? ADDRESS[name] : NOT_MY_ADDRESS;
}
