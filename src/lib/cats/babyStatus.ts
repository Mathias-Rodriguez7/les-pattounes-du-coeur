import { BABY_MAX_AGE_DAYS } from '#lib/constants/cat.ts';

const DAY = 24 * 60 * 60 * 1000;

/**
 * Le statut d'un chat à sa création (signalement n°11) : un chaton de moins de 2 mois passe en
 * « Bébé » au lieu de « Disponible » ou « En socia ». Les autres statuts choisis restent.
 */
export function statusAtCreation<S extends string>(
	status: S,
	birthDate: Date | string | null | undefined,
	now = new Date()
): S | 'BABY' {
	if (status !== 'AVAILABLE' && status !== 'SOCIALIZE') return status;
	if (!birthDate) return status;
	const age = now.getTime() - new Date(birthDate).getTime();
	return age < BABY_MAX_AGE_DAYS * DAY ? 'BABY' : status;
}
