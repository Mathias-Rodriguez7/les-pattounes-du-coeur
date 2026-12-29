import type { Component } from 'svelte';
import {
	CalendarClock,
	FileSearch,
	HeartHandshake,
	HouseHeart,
	MailPlus,
	Megaphone,
	Sparkles,
	Syringe,
	TriangleAlert,
	UserSearch,
	Heart,
	Send,
	CirclePause
} from '@lucide/svelte';
import type { TaskRule } from '#lib/constants/tasks.ts';

// =====================================================================
// Les vues d'ensemble « À faire » des pages du dashboard (Chats, FA, Bénévoles, Formulaires) :
// chaque tâche appartient à une famille (une pastille de filtre, une couleur, une icône)
// et a un libellé court (« Relire et publier »).
// =====================================================================

export type TaskFamily =
	| 'HOME'
	| 'FOLLOW'
	| 'PUBLICATION'
	| 'CARE'
	| 'PROFILE'
	| 'TO_ASSIGN'
	| 'TO_STUDY'
	| 'ADOPTION'
	| 'INVITATION'
	| 'AVAILABILITY'
	| 'OVERLOAD'
	| 'PROPOSAL'
	| 'PAUSE';

/** Les classes Tailwind d'une couleur : la pastille, le bord de la ligne, l'icône */
const TONES = {
	red: { pill: 'bg-red-100 text-red-800', border: 'border-l-red-500', icon: 'text-red-600' },
	violet: {
		pill: 'bg-violet-100 text-violet-800',
		border: 'border-l-violet-500',
		icon: 'text-violet-600'
	},
	amber: {
		pill: 'bg-amber-100 text-amber-800',
		border: 'border-l-amber-500',
		icon: 'text-amber-600'
	},
	sky: { pill: 'bg-sky-100 text-sky-800', border: 'border-l-sky-500', icon: 'text-sky-600' },
	pink: { pill: 'bg-pink-100 text-pink-800', border: 'border-l-pink-500', icon: 'text-pink-600' },
	orange: {
		pill: 'bg-orange-100 text-orange-800',
		border: 'border-l-orange-500',
		icon: 'text-orange-600'
	},
	slate: {
		pill: 'bg-slate-100 text-slate-700',
		border: 'border-l-slate-400',
		icon: 'text-slate-500'
	}
};

export interface TaskFamilyMeta {
	label: string;
	icon: Component<{ class?: string }>;
	pill: string;
	border: string;
	iconClass: string;
}

const family = (
	label: string,
	icon: TaskFamilyMeta['icon'],
	tone: keyof typeof TONES
): TaskFamilyMeta => ({
	label,
	icon,
	pill: TONES[tone].pill,
	border: TONES[tone].border,
	iconClass: TONES[tone].icon
});

/** L'ordre des pastilles, et leur allure */
export const TASK_FAMILIES: Record<TaskFamily, TaskFamilyMeta> = {
	OVERLOAD: family('Surchargées', TriangleAlert, 'red'),
	PROPOSAL: family('Propositions', Send, 'violet'),
	PAUSE: family('En pause', CirclePause, 'orange'),
	TO_ASSIGN: family('À confier', UserSearch, 'red'),
	HOME: family('FA', HouseHeart, 'red'),
	TO_STUDY: family('À étudier', FileSearch, 'amber'),
	ADOPTION: family('Adoption', Heart, 'pink'),
	FOLLOW: family('Suivi', HeartHandshake, 'violet'),
	PUBLICATION: family('Publication', Megaphone, 'amber'),
	CARE: family('Soins', Syringe, 'sky'),
	INVITATION: family('Invitations', MailPlus, 'violet'),
	PROFILE: family('Fiche', Sparkles, 'slate'),
	AVAILABILITY: family('Disponibilité', CalendarClock, 'slate')
};
export const TASK_FAMILY_ORDER = Object.keys(TASK_FAMILIES) as TaskFamily[];

/** Ce qu'est chaque tâche : son libellé court et sa famille */
const KINDS: Partial<Record<TaskRule, { label: string; family: TaskFamily }>> = {
	C1: { label: 'Trouver une famille d’accueil', family: 'HOME' },
	C2: { label: 'Relancer les FA contactées', family: 'HOME' },
	C8: { label: 'Reprendre le placement', family: 'HOME' },
	C9: { label: 'Valider l’arrivée', family: 'HOME' },
	C10: { label: 'Choisir son statut', family: 'PROFILE' },
	C3: { label: 'Associer une bénévole', family: 'FOLLOW' },
	A1: { label: 'Finaliser l’adoption', family: 'FOLLOW' },
	A2: { label: 'Préparer la fin d’essai', family: 'FOLLOW' },
	C5: { label: 'Proposer à l’adoption', family: 'PUBLICATION' },
	C7: { label: 'Relire et publier', family: 'PUBLICATION' },
	V1: { label: 'Rappel de vaccin', family: 'CARE' },
	V2: { label: 'Stérilisation', family: 'CARE' },
	V4: { label: 'Identification', family: 'CARE' },
	V5: { label: 'Bilan senior', family: 'CARE' },
	C4: { label: 'Compléter la fiche', family: 'PROFILE' },
	C6: { label: 'Mettre en avant', family: 'PROFILE' },
	F4: { label: 'À confier à une bénévole', family: 'TO_ASSIGN' },
	F1: { label: 'Candidature FA à étudier', family: 'TO_STUDY' },
	B1: { label: 'Candidature bénévole à étudier', family: 'TO_STUDY' },
	A3: { label: 'Demande d’adoption à traiter', family: 'ADOPTION' },
	F2: { label: 'Relancer la signature du contrat', family: 'INVITATION' },
	B2: { label: 'Relancer l’invitation', family: 'INVITATION' },
	F5: { label: 'Toujours indisponible ?', family: 'AVAILABILITY' },
	F6: { label: 'Compléter les coordonnées', family: 'PROFILE' },
	B3: { label: 'Répartir ses tâches', family: 'OVERLOAD' },
	S0: { label: 'SOS à valider', family: 'TO_STUDY' },
	S1: { label: 'SOS à prendre en charge', family: 'TO_ASSIGN' },
	S2: { label: 'SOS sans nouvelles', family: 'FOLLOW' }
};

/** Une règle sans fiche ici (SOS…) garde son titre et va dans « Suivi » */
export function taskKind(rule: TaskRule, fallbackLabel: string) {
	return KINDS[rule] ?? { label: fallbackLabel, family: 'FOLLOW' as const };
}
