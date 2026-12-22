// =====================================================================
// Les frais d'adoption (outil de gestion SEULEMENT : jamais sur le site public, à la demande
// de l'association). Un chaton (moins de 6 mois) : 100 € ; un adulte (6 mois et plus) : 150 €.
// =====================================================================

export const ADOPTION_FEES = { kitten: 100, adult: 150 } as const;

/** Le montant pour ce chat, d'après sa date de naissance (inconnue : null) */
export function adoptionFee(
	birthDate: Date | string | null | undefined,
	now = new Date()
): { amount: number; label: string } | null {
	if (!birthDate) return null;
	const sixMonths = new Date(birthDate);
	sixMonths.setMonth(sixMonths.getMonth() + 6);
	return sixMonths > now
		? { amount: ADOPTION_FEES.kitten, label: 'chaton, moins de 6 mois' }
		: { amount: ADOPTION_FEES.adult, label: 'adulte, 6 mois et plus' };
}
