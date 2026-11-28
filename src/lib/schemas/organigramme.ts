// src/lib/schemas/organigramme.ts
import { z } from 'zod';
import { POLE_COLOR_KEYS } from '#lib/constants/organigramme.ts';

// Les modifications de l'organigramme (admin). Les listes (membres d'un pôle, personnes d'une
// carte) arrivent en JSON dans un champ caché.

const emptyToNull = (value: unknown) => (value === '' ? null : value);
const optionalText = (max: number) =>
	z.preprocess(emptyToNull, z.string().trim().max(max, `Max ${max} caractères`).nullish());
const optionalId = z.preprocess(emptyToNull, z.uuid().nullish());

/** Un champ caché en JSON → sa valeur (un JSON illisible devient une erreur de validation) */
function json<T extends z.ZodType>(schema: T) {
	return z.preprocess((value) => {
		if (typeof value !== 'string' || value === '') return [];
		try {
			return JSON.parse(value);
		} catch {
			return value;
		}
	}, schema);
}

/** Une ligne par entrée (textarea) → la liste, sans lignes vides */
const lines = z.preprocess(
	(value) =>
		typeof value === 'string'
			? value
					.split('\n')
					.map((line) => line.trim())
					.filter(Boolean)
			: [],
	z.array(z.string().max(200, 'Max 200 caractères par ligne')).max(30, 'Max 30 lignes')
);

export const BUREAU_FIELDS = ['PRESIDENT', 'VICE_PRESIDENT', 'TREASURER', 'SECRETARY'] as const;

export const bureauSchema = z
	.object(
		Object.fromEntries(BUREAU_FIELDS.map((key) => [key, optionalId])) as Record<
			(typeof BUREAU_FIELDS)[number],
			typeof optionalId
		>
	)
	.refine(
		(data) => {
			const ids = Object.values(data).filter(Boolean);
			return new Set(ids).size === ids.length;
		},
		{ message: 'Une personne ne peut avoir qu’une fonction au bureau' }
	);

export const poleSchema = z.object({
	poleId: optionalId,
	name: z.string().trim().min(1, 'Le nom du pôle est obligatoire').max(60, 'Max 60 caractères'),
	color: z.enum(POLE_COLOR_KEYS, 'Choisissez une couleur'),
	icon: optionalText(30),
	members: json(
		z
			.array(
				z.object({
					volunteerId: z.uuid(),
					isLead: z.boolean(),
					fonction: z.string().trim().max(60, 'Max 60 caractères').nullable()
				})
			)
			.max(200)
	)
});

export const idSchema = z.object({ id: z.uuid() });
export const moveSchema = z.object({ id: z.uuid(), direction: z.enum(['up', 'down']) });

export const dutySchema = z.object({
	dutyId: optionalId,
	section: z.enum(['ENTRY', 'STEP', 'SUPPORT']),
	title: z.string().trim().min(1, 'Le titre est obligatoire').max(60, 'Max 60 caractères'),
	icon: optionalText(30),
	poleId: optionalId,
	actor: optionalText(80),
	detail: optionalText(500),
	note: optionalText(120),
	link: z.preprocess(
		emptyToNull,
		z
			.string()
			.trim()
			.max(300)
			.refine((v) => v.startsWith('/') || /^https?:\/\//.test(v), {
				message: 'Une page de l’outil (/dashboard/…) ou une adresse web (https://…)'
			})
			.nullish()
	),
	targetStepId: optionalId,
	items: lines,
	people: json(z.array(z.uuid()).max(50))
});
