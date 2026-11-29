// src/lib/constants/organigramme.ts
import type { BureauRole, OrgDutySection } from '@prisma/client';

/** La fonction au bureau, dans l'ordre d'affichage de l'organigramme */
export const BUREAU_ROLE: Record<BureauRole, string> = {
	PRESIDENT: 'Présidente',
	VICE_PRESIDENT: 'Vice-présidente',
	TREASURER: 'Trésorière',
	SECRETARY: 'Secrétaire'
};

export const BUREAU_ROLE_OPTIONS = Object.entries(BUREAU_ROLE).map(([value, label]) => ({
	value,
	label
}));

/**
 * Les couleurs possibles d'un pôle. Tout reste dans la teinte du pôle (pas de blanc posé sur
 * la couleur). Classes écrites en entier pour que Tailwind les garde.
 * col : la colonne ou la bande · head : la tête du pôle · text : titres posés dessus ·
 * dot : une pastille (fond + cercle) · card : un groupe dans la colonne · pill : une étiquette ·
 * line / dash / connector : les traits de liaison · tile : une tuile « En soutien ».
 */
export const POLE_COLORS = {
	amber: {
		label: 'Ocre',
		col: 'bg-amber-50 border-amber-300',
		head: 'bg-amber-100 text-amber-900',
		text: 'text-amber-900',
		dot: 'bg-amber-100 text-amber-800 ring-amber-400',
		card: 'bg-amber-100/60 border-amber-200',
		pill: 'bg-amber-100 text-amber-900',
		line: 'bg-amber-300',
		connector: 'after:bg-amber-300',
		dash: 'border-amber-300',
		tile: 'bg-amber-50 text-amber-900 border-amber-300'
	},
	coral: {
		label: 'Corail',
		col: 'bg-orange-50 border-orange-300',
		head: 'bg-orange-100 text-orange-900',
		text: 'text-orange-900',
		dot: 'bg-orange-100 text-orange-800 ring-orange-400',
		card: 'bg-orange-100/60 border-orange-200',
		pill: 'bg-orange-100 text-orange-900',
		line: 'bg-orange-300',
		connector: 'after:bg-orange-300',
		dash: 'border-orange-300',
		tile: 'bg-orange-50 text-orange-900 border-orange-300'
	},
	teal: {
		label: 'Vert d’eau',
		col: 'bg-teal-50 border-teal-300',
		head: 'bg-teal-100 text-teal-900',
		text: 'text-teal-900',
		dot: 'bg-teal-100 text-teal-800 ring-teal-400',
		card: 'bg-teal-100/60 border-teal-200',
		pill: 'bg-teal-100 text-teal-900',
		line: 'bg-teal-300',
		connector: 'after:bg-teal-300',
		dash: 'border-teal-300',
		tile: 'bg-teal-50 text-teal-900 border-teal-300'
	},
	blue: {
		label: 'Bleu',
		col: 'bg-blue-50 border-blue-300',
		head: 'bg-blue-100 text-blue-900',
		text: 'text-blue-900',
		dot: 'bg-blue-100 text-blue-800 ring-blue-400',
		card: 'bg-blue-100/60 border-blue-200',
		pill: 'bg-blue-100 text-blue-900',
		line: 'bg-blue-300',
		connector: 'after:bg-blue-300',
		dash: 'border-blue-300',
		tile: 'bg-blue-50 text-blue-900 border-blue-300'
	},
	violet: {
		label: 'Violet',
		col: 'bg-violet-50 border-violet-300',
		head: 'bg-violet-100 text-violet-900',
		text: 'text-violet-900',
		dot: 'bg-violet-100 text-violet-800 ring-violet-400',
		card: 'bg-violet-100/60 border-violet-200',
		pill: 'bg-violet-100 text-violet-900',
		line: 'bg-violet-300',
		connector: 'after:bg-violet-300',
		dash: 'border-violet-300',
		tile: 'bg-violet-50 text-violet-900 border-violet-300'
	},
	pink: {
		label: 'Rose',
		col: 'bg-pink-50 border-pink-300',
		head: 'bg-pink-100 text-pink-900',
		text: 'text-pink-900',
		dot: 'bg-pink-100 text-pink-800 ring-pink-400',
		card: 'bg-pink-100/60 border-pink-200',
		pill: 'bg-pink-100 text-pink-900',
		line: 'bg-pink-300',
		connector: 'after:bg-pink-300',
		dash: 'border-pink-300',
		tile: 'bg-pink-50 text-pink-900 border-pink-300'
	},
	green: {
		label: 'Vert',
		col: 'bg-green-50 border-green-300',
		head: 'bg-green-100 text-green-900',
		text: 'text-green-900',
		dot: 'bg-green-100 text-green-800 ring-green-400',
		card: 'bg-green-100/60 border-green-200',
		pill: 'bg-green-100 text-green-900',
		line: 'bg-green-300',
		connector: 'after:bg-green-300',
		dash: 'border-green-300',
		tile: 'bg-green-50 text-green-900 border-green-300'
	}
} as const;

export type PoleColor = keyof typeof POLE_COLORS;
export const POLE_COLOR_KEYS = Object.keys(POLE_COLORS) as [PoleColor, ...PoleColor[]];

/** Le neutre : un pôle sans couleur, une étape sans pôle */
export const NEUTRAL_COLOR = {
	label: 'Gris',
	col: 'bg-muted/50 border-border',
	head: 'bg-muted text-foreground',
	text: 'text-foreground',
	dot: 'bg-muted text-foreground ring-border',
	card: 'bg-muted/60 border-border',
	pill: 'bg-muted text-foreground',
	line: 'bg-border',
	connector: 'after:bg-border',
	dash: 'border-border',
	tile: 'bg-card text-foreground border-border'
} as const;

export type PoleTone = (typeof POLE_COLORS)[PoleColor] | typeof NEUTRAL_COLOR;

export const poleColor = (color: string | null | undefined): PoleTone =>
	color && color in POLE_COLORS ? POLE_COLORS[color as PoleColor] : NEUTRAL_COLOR;

/** Les trois blocs de la vue Fonctionnement */
export const ORG_DUTY_SECTION: Record<OrgDutySection, { label: string; hint: string }> = {
	ENTRY: {
		label: 'Une demande arrive',
		hint: 'Si on te contacte en direct (SMS, mail, téléphone perso), où envoyer la personne'
	},
	STEP: { label: "Le parcours d'un chat", hint: 'Du SOS à l’adoption, qui fait quoi' },
	SUPPORT: { label: 'En soutien', hint: 'Les activités qui font tourner l’association' }
};
