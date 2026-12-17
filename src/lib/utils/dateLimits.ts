// Les limites des dates saisies : partagées par le calendrier (DatePicker) et les schémas serveur.
// Un chat vit rarement plus de 25 ans : 40 ans laisse de la marge (vieux dossiers compris).
// Une personne (date de naissance d'un adoptant, d'une bénévole) : jusqu'à 110 ans.

export const CAT_MAX_YEARS = 40;
export const PERSON_MAX_YEARS = 110;
/** L'âge minimum pour adopter (vérifié aussi par le schéma : adultBirthDate) */
export const ADULT_AGE = 18;

export const CAT_DATE_MESSAGE = `La date ne peut pas remonter à plus de ${CAT_MAX_YEARS} ans`;

/** Le même jour, il y a `years` ans, à minuit (heure locale) */
export function yearsAgo(years: number, from: Date = new Date()): Date {
	const date = new Date(from);
	date.setFullYear(date.getFullYear() - years);
	date.setHours(0, 0, 0, 0);
	return date;
}

/** Le même jour, dans `years` ans, à minuit (heure locale) */
export function yearsAhead(years: number, from: Date = new Date()): Date {
	return yearsAgo(-years, from);
}

/** Un placement se prépare à l'avance (FA trouvée, date convenue) : jusqu'à 2 ans plus tard */
export const PLACEMENT_YEARS_AHEAD = 2;

/** Une date liée à un chat (naissance, maladie…) : pas avant la limite. Rien = accepté */
export function isWithinCatYears(date: Date | null | undefined, from: Date = new Date()): boolean {
	return date == null || date >= yearsAgo(CAT_MAX_YEARS, from);
}
