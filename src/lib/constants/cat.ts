import type { CatDocumentKind, CareType, CatStatus, Outdoor } from '@prisma/client';

export const CAT_SEX = [
	{ value: 'MALE', label: 'Mâle' },
	{ value: 'FEMALE', label: 'Femelle' },
	{ value: 'UNKNOWN', label: 'Inconnu' }
] satisfies Array<{ value: string; label: string }>;

export const CAT_STATUS = [
	{ value: 'AVAILABLE', label: 'Disponible' },
	{ value: 'SOCIALIZE', label: 'En socia' },
	{ value: 'MEDICAL', label: 'En soins' },
	{ value: 'BABY', label: 'Bébé' },
	{ value: 'LONG_TERM', label: 'FALD' },
	{ value: 'ADOPTED', label: 'Adopté' },
	{ value: 'FREE', label: 'Libre' },
	{ value: 'DEAD', label: 'Décédé' }
] satisfies Array<{ value: string; label: string }>;

/**
 * Le badge de catégorie du tableau des chats, à côté du N° (signalement n°34) : on voit d'un
 * coup d'œil qui est en socia, en soins, bébé… « Disponible » n'en a pas (le cas le plus
 * courant) ; un chat adopté (couleur du nom) ou libre (ville du relâchage) se reconnaît déjà.
 */
export const CAT_STATUS_BADGE: Partial<Record<CatStatus, { label: string; badgeClass: string }>> = {
	SOCIALIZE: { label: 'En socia', badgeClass: 'bg-orange-100 text-orange-800' },
	MEDICAL: { label: 'En soins', badgeClass: 'bg-red-100 text-red-800' },
	BABY: { label: 'Bébé', badgeClass: 'bg-pink-100 text-pink-800' },
	LONG_TERM: { label: 'FALD', badgeClass: 'bg-violet-100 text-violet-800' },
	DEAD: { label: 'Décédé', badgeClass: 'bg-gray-100 text-gray-700' }
};

/**
 * Pris en charge par l'asso (signalement n°11) : disponible, ou pas adoptable pour l'instant
 * (en socia, en soins, bébé) ou jamais (FALD). Seul « Disponible » est visible sur le site public.
 * Les tâches de soins (vaccins, bilan senior…) concernent tous ces chats ; l'adoption, non
 */
export const IN_CARE_STATUSES = ['AVAILABLE', 'SOCIALIZE', 'MEDICAL', 'BABY', 'LONG_TERM'] as const;

export function isInCareStatus(status: string): boolean {
	return (IN_CARE_STATUSES as readonly string[]).includes(status);
}

/** « Proposer à l'adoption » : pas un bébé (il passe d'abord par la tâche des 2 mois) ni un FALD */
export const PROPOSABLE_STATUSES = ['AVAILABLE', 'SOCIALIZE', 'MEDICAL'] as const;

/** Un bébé : moins de 2 mois. À la création, un chat de cet âge passe en « Bébé » */
export const BABY_MAX_AGE_DAYS = 61;

/** Les statuts d'un chat asso : « Libre » est réservé aux chats libres (leur propre formulaire) */
export const ASSO_CAT_STATUS = CAT_STATUS.filter((status) => status.value !== 'FREE');

export const CAT_HAIR_LENGTH = [
	{ value: 'SHORT', label: 'Court' },
	{ value: 'MEDIUM', label: 'Moyen' },
	{ value: 'LONG', label: 'Long' }
] satisfies Array<{ value: string; label: string }>;

export const CAT_VACCINATE = [
	{ value: 'YES', label: 'Oui' },
	{ value: 'NO', label: 'Non' },
	{ value: 'PARTIAL', label: 'Partiel' }
] satisfies Array<{ value: string; label: string }>;

/**
 * Ce dont un chat a besoin dehors (null : « Non renseigné »). label : sa fiche (« Extérieur :
 * Pas nécessaire ») | short : les pastilles des formulaires. L'extérieur d'une FA : HOST_OUTDOOR
 */
export const CAT_OUTDOOR_NEED: Record<Outdoor, { label: string; short: string }> = {
	NONE: { label: 'Pas nécessaire', short: 'Pas besoin' },
	TERRACE: { label: 'Balcon ou terrasse', short: 'Terrasse' },
	GARDEN: { label: 'Jardin', short: 'Jardin' }
};

export const CAT_AGE = [
	{ value: 'Chaton', label: 'Chaton (< 6 mois)' },
	{ value: 'Junior', label: 'Junior (< 3 ans)' },
	{ value: 'Adulte', label: 'Adulte (< 10 ans)' },
	{ value: 'Senior', label: 'Senior (10 ans +)' }
] satisfies Array<{ value: string; label: string }>;

export const CAT_SECTION_CONFIG = {
	statuts: { icon: 'Eye', label: 'Statuts', color: 'cyan' },
	adoptions: { icon: 'heart', label: 'Adoptant', color: 'pink' },
	volunteer: { icon: 'users', label: 'Bénévole', color: 'teal' },
	host: { icon: 'house', label: 'FA', color: 'violet' },
	health: { icon: 'cat', label: 'Santé', color: 'fuchsia' },
	sicknesses: { icon: 'clipboardPlus', label: 'Maladies', color: 'lime' },
	placements: { icon: 'house', label: 'Accueil', color: 'blue' },
	profile: { icon: 'user', label: 'Profil', color: 'emerald' },
	compatibility: { icon: 'paw', label: 'Compatibilité', color: 'orange' },
	description: { icon: 'fileUser', label: 'Description', color: 'gray' },
	history: { icon: 'history', label: 'Historique des placements', color: 'gray' },
	documents: { icon: 'file', label: 'Documents', color: 'amber' },
	cares: { icon: 'syringe', label: 'Soins', color: 'emerald' }
} as const;

/** Types de documents administratifs d'un chat */
export const CAT_DOCUMENT_KIND = {
	SURRENDER: { label: 'Acte d’abandon', color: 'bg-orange-100 text-orange-800' },
	ADOPTION_CONTRACT: { label: 'Contrat d’adoption', color: 'bg-green-100 text-green-800' },
	ADOPTION_COMMITMENT: {
		label: 'Certificat d’engagement',
		color: 'bg-emerald-100 text-emerald-800'
	},
	ADOPTION_RETURN: { label: 'Retour d’adoption', color: 'bg-red-100 text-red-800' },
	VET_CERTIFICATE: { label: 'Certificat vétérinaire', color: 'bg-sky-100 text-sky-800' },
	OTHER: { label: 'Autre document', color: 'bg-gray-100 text-gray-800' }
} satisfies Record<CatDocumentKind, { label: string; color: string }>;

/** Les mêmes, au format attendu par SelectField */
export const CAT_DOCUMENT_KIND_OPTIONS = Object.entries(CAT_DOCUMENT_KIND).map(
	([value, { label }]) => ({ value, label })
);

export const CAT_CARE_TYPES = {
	VACCINE: { label: 'Vaccination', color: 'bg-green-100 text-green-800' },
	TREATMENT: { label: 'Traitement', color: 'bg-blue-100 text-blue-800' },
	SURGERY: { label: 'Chirurgie', color: 'bg-red-100 text-red-800' },
	CONTROL: { label: 'Contrôle', color: 'bg-yellow-100 text-yellow-800' },
	SENIOR_CHECKUP: { label: 'Bilan senior', color: 'bg-amber-100 text-amber-800' },
	STERILIZE: { label: 'Stérilisation', color: 'bg-purple-100 text-purple-800' },
	DEWORMING: { label: 'Déparasitage', color: 'bg-yellow-100 text-yellow-800' },
	FIV_TEST: { label: 'Test FIV/FeLV', color: 'bg-pink-100 text-pink-800' },
	IDENTIFICATION: { label: 'Identification', color: 'bg-indigo-100 text-indigo-800' },
	OTHER: { label: 'Autre soin', color: 'bg-gray-100 text-gray-800' }
} satisfies Record<CareType, { label: string; color: string }>;

export const CAT_CARE_TYPE_OPTIONS = Object.entries(CAT_CARE_TYPES).map(([value, { label }]) => ({
	value,
	label
}));
