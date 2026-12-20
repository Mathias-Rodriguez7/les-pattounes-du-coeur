/**
 * La santé d'un chat telle que l'affiche le site public (test UX, bloc « Adopter »).
 * Une croix rouge « Non » inquiétait les visiteurs alors que c'est prévu. Les règles de l'association :
 * - l'identification et le vermifuge sont toujours faits avant l'adoption ;
 * - un chat de 6 mois et plus est proposé stérilisé ; un chaton, c'est l'adoptant qui le fait
 *   stériliser à ses 6 mois ;
 * - le test FIV/FeLV n'est pas fait automatiquement.
 */

export const STERILIZATION_AGE_MONTHS = 6;

export type PublicHealthLine = {
	key: 'sterilized' | 'identified' | 'dewormed' | 'fivTest';
	label: string;
	/** Fait : coche verte */
	done: boolean;
	/** Pas encore fait : ce qui est prévu, en clair (sans croix rouge) */
	note?: string;
};

type HealthFields = {
	birthDate: Date | string | null;
	isSterilize: boolean | null;
	isAlreadySterilized: boolean | null;
	isIdentify: boolean | null;
	isDeworming: boolean | null;
	isFivTest: boolean | null;
};

export const BEFORE_ADOPTION = 'Fait avant l’adoption';
export const BY_ADOPTER = 'À faire par l’adoptant à 6 mois';
export const ASK_ASSOCIATION = 'À voir avec l’association';
export const NOT_DONE = 'Non réalisé';

/** L'âge en mois révolus (un chat né le 20 juin a 5 mois le 19 décembre, 6 le 20) */
export function ageInFullMonths(birthDate: Date | string, now = new Date()): number {
	const birth = new Date(birthDate);
	let months = (now.getFullYear() - birth.getFullYear()) * 12 + (now.getMonth() - birth.getMonth());
	if (now.getDate() < birth.getDate()) months -= 1;
	return Math.max(0, months);
}

function sterilizationNote(birthDate: Date | string | null, now: Date): string {
	if (!birthDate) return ASK_ASSOCIATION;
	return ageInFullMonths(birthDate, now) >= STERILIZATION_AGE_MONTHS ? BEFORE_ADOPTION : BY_ADOPTER;
}

export function publicHealth(cat: HealthFields, now = new Date()): PublicHealthLine[] {
	const sterilized = cat.isSterilize === true || cat.isAlreadySterilized === true;
	return [
		{
			key: 'sterilized',
			label: 'Stérilisé·e',
			done: sterilized,
			note: sterilized ? undefined : sterilizationNote(cat.birthDate, now)
		},
		{
			key: 'identified',
			label: 'Identifié·e',
			done: cat.isIdentify === true,
			note: cat.isIdentify === true ? undefined : BEFORE_ADOPTION
		},
		{
			key: 'dewormed',
			label: 'Vermifugé·e',
			done: cat.isDeworming === true,
			note: cat.isDeworming === true ? undefined : BEFORE_ADOPTION
		},
		{
			key: 'fivTest',
			label: 'Test FIV/FeLV',
			done: cat.isFivTest === true,
			note: cat.isFivTest === true ? undefined : NOT_DONE
		}
	];
}
