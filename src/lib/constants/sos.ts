// src/lib/constants/sos.ts
import type {
	SosCatCount,
	SosCategory,
	SosDanger,
	SosDismissReason,
	SosSeenSince,
	SosSource,
	SosStatus
} from '@prisma/client';

/** Les types de signalement SOS : utilisés par le formulaire, le schéma ET l'e-mail */
export const SOS_ALERT_TYPES = {
	injured: 'Chat blessé ou malade',
	danger: 'Chat en danger',
	found_kittens: 'Chatons trouvés / vus',
	unneutered: 'Chats errants non stérilisés',
	sociable_stray: 'Chat sociable sans propriétaire',
	abandon: 'Je ne peux plus garder mon chat',
	other: 'Autre'
} as const;

export type SosAlertType = keyof typeof SOS_ALERT_TYPES;

/** Au format attendu par SelectField */
export const SOS_ALERT_TYPE_OPTIONS = Object.entries(SOS_ALERT_TYPES).map(([value, label]) => ({
	value,
	label
}));

// =====================================================================
// Le suivi d'un SOS dans l'appli (page SOS) : statut, catégorie, provenance, fin sans suite.
// label : badges et listes · color : badge
// =====================================================================

export const SOS_STATUS = {
	PENDING: { label: 'À valider', color: 'bg-amber-100 text-amber-800' },
	NEW: { label: 'À prendre', color: 'bg-violet-100 text-violet-800' },
	IN_PROGRESS: { label: 'En cours', color: 'bg-blue-100 text-blue-800' },
	CLOSED: { label: 'Clôturé', color: 'bg-green-100 text-green-800' },
	DISMISSED: { label: 'Sans suite', color: 'bg-gray-100 text-gray-700' }
} satisfies Record<SosStatus, { label: string; color: string }>;

/** L'ordre des puces de filtre (Object.keys garde l'ordre d'écriture) */
export const SOS_STATUS_ORDER = Object.keys(SOS_STATUS) as SosStatus[];

/** La catégorie choisie par la bénévole (remplace le type choisi sur le site) */
export const SOS_CATEGORY = {
	GIVEN: { label: 'Chat donné', color: 'bg-violet-100 text-violet-800' },
	FOUND: { label: 'Chat trouvé', color: 'bg-blue-100 text-blue-800' },
	TREATED: { label: 'Chat soigné', color: 'bg-rose-100 text-rose-800' },
	STERILIZED: { label: 'Chat stérilisé', color: 'bg-teal-100 text-teal-800' }
} satisfies Record<SosCategory, { label: string; color: string }>;

export const SOS_CATEGORY_OPTIONS = (Object.keys(SOS_CATEGORY) as SosCategory[]).map((value) => ({
	value,
	label: SOS_CATEGORY[value].label
}));

export const SOS_SOURCE = {
	WEBSITE: 'Via le site',
	PHONE: 'Téléphone',
	EMAIL: 'Mail',
	OTHER: 'Autre'
} satisfies Record<SosSource, string>;

/** Pour la saisie à la main : « Via le site » n'a pas de sens (c'est automatique) */
export const SOS_MANUAL_SOURCE_OPTIONS = (['PHONE', 'EMAIL', 'OTHER'] as const).map((value) => ({
	value,
	label: SOS_SOURCE[value]
}));

/** Les motifs de « sans suite » (la liste des clientes). « Chat perdu » et « demande de
 *  renseignements » n'en font plus partie : le formulaire du site les aiguille ailleurs. */
export const SOS_DISMISS_REASON = {
	GHOST: 'Ghost (plus de nouvelles de la personne)',
	HANDLED_BY_REPORTER: 'Géré par la personne qui a signalé',
	DECEASED: 'Chat décédé avant la prise en charge',
	OTHER_ASSOCIATION: 'Géré par une autre association',
	OUT_OF_AREA: 'Hors secteur',
	CARE_REQUEST: 'Demande de soins',
	DUPLICATE: 'Doublon',
	NOT_SEEN_AGAIN: 'Chat pas revu',
	OWNER_FOUND: 'Propriétaire retrouvé'
} satisfies Record<SosDismissReason, string>;

export const SOS_DISMISS_REASON_OPTIONS = (
	Object.keys(SOS_DISMISS_REASON) as SosDismissReason[]
).map((value) => ({ value, label: SOS_DISMISS_REASON[value] }));

// =====================================================================
// Les réponses du formulaire du site (et de la saisie dans l'outil) pour trier les SOS
// =====================================================================

export const SOS_CAT_COUNT = {
	ONE: '1 chat',
	FEW: '2 à 3 chats',
	MANY: 'Plus de 3 chats'
} satisfies Record<SosCatCount, string>;

/** Le libellé court des pastilles du formulaire public */
export const SOS_CAT_COUNT_SHORT = { ONE: '1', FEW: '2 à 3', MANY: 'Plus' } satisfies Record<
	SosCatCount,
	string
>;

export const SOS_DANGER = {
	YES: 'En danger immédiat',
	NO: 'Pas de danger immédiat',
	UNKNOWN: 'Danger : ne sait pas'
} satisfies Record<SosDanger, string>;

export const SOS_DANGER_SHORT = {
	YES: 'Oui',
	NO: 'Non',
	UNKNOWN: 'Je ne sais pas'
} satisfies Record<SosDanger, string>;

export const SOS_SEEN_SINCE = {
	TODAY: "Aujourd'hui",
	FEW_DAYS: 'Quelques jours',
	WEEKS: 'Plusieurs semaines',
	LONGER: 'Plus longtemps'
} satisfies Record<SosSeenSince, string>;

const toOptions = <K extends string>(labels: Record<K, string>) =>
	(Object.keys(labels) as K[]).map((value) => ({ value, label: labels[value] }));

export const SOS_CAT_COUNT_OPTIONS = toOptions(SOS_CAT_COUNT);
export const SOS_DANGER_OPTIONS = toOptions(SOS_DANGER);
export const SOS_SEEN_SINCE_OPTIONS = toOptions(SOS_SEEN_SINCE);
export const SOS_APPROACHABLE_OPTIONS = [
	{ value: 'true', label: 'Approchable' },
	{ value: 'false', label: 'Pas approchable' }
];
