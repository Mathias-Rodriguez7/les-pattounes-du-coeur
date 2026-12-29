export const DISTRICT_LABELS = {
	HOPITAUX_FACULTES: 'Hôpitaux-Facultés',
	CROIX_D_ARGENT: 'Croix d’Argent',
	PORT_MARIANNE: 'Port-Marianne',
	CENTRE_VILLE: 'Centre-Ville',
	CEVENNES: 'Cévennes',
	PRES_D_ARENES: 'Près d’Arènes',
	MOSSON: 'Mosson'
} as const;

export type District = keyof typeof DISTRICT_LABELS;

/**
 * Les quartiers au format des listes déroulantes (SelectField).
 * Calculé UNE seule fois, ici : tous les formulaires qui proposent un quartier l'importent.
 */
export const DISTRICT_OPTIONS = Object.entries(DISTRICT_LABELS).map(([value, label]) => ({
	value,
	label
}));

/** Le nom lisible d'un quartier ('MOSSON' → 'Mosson'), ou null s'il n'y en a pas */
export function districtLabel(district: string | null | undefined): string | null {
	return district && district in DISTRICT_LABELS ? DISTRICT_LABELS[district as District] : null;
}

/** La ville est Montpellier (sans tenir compte des majuscules ni des espaces) */
export function isMontpellier(city: string | null | undefined): boolean {
	return city?.trim().toLowerCase() === 'montpellier';
}

/**
 * Le quartier à afficher : il n'existe qu'à Montpellier. Ailleurs, null (on n'affiche pas la case).
 * Sans ville (un SOS repéré par sa position), le quartier enregistré est gardé.
 */
export function districtOf(place: {
	city?: string | null;
	district?: string | null;
}): string | null {
	return isMontpellier(place.city) || !place.city ? districtLabel(place.district) : null;
}

/**
 * Le lieu court d'une personne ou d'un SOS : le quartier à Montpellier, sinon la ville.
 * `isCity` : c'est une ville (affichée en italique, pour la distinguer d'un quartier).
 */
export function placeLabel(place: { city?: string | null; district?: string | null }): {
	label: string;
	isCity: boolean;
} {
	const district = districtOf(place);
	if (district) return { label: district, isCity: false };
	if (place.city) return { label: place.city, isCity: true };
	return { label: '—', isCity: false };
}
