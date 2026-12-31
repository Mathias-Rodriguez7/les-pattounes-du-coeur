import { z } from 'zod';
import { spamShape } from '#lib/schemas/spam.ts';
import { householdShape } from '#lib/hosts/household.ts';
import { District, HostType, Heal, Socialize, BabyFeeding } from '@prisma/client';
import { booleanField, emailField, phoneField, postalCodeField } from '#lib/schemas/fields.ts';
import { OUTDOOR_VALUES } from '#lib/hosts/outdoor.ts';

// ✅ Convertir les enums Prisma en arrays pour z.enum()
const districtEnum = z
	.enum(Object.values(District) as [string, ...string[]])
	.transform((val) => val as District);
const hostTypeEnum = z
	.enum(Object.values(HostType) as [string, ...string[]])
	.transform((val) => val as HostType);
const healEnum = z
	.enum(Object.values(Heal) as [string, ...string[]])
	.transform((val) => val as Heal);
const socializeEnum = z
	.enum(Object.values(Socialize) as [string, ...string[]])
	.transform((val) => val as Socialize);
const babyFeedingEnum = z
	.enum(Object.values(BabyFeeding) as [string, ...string[]])
	.transform((val) => val as BabyFeeding);

// ✅ Convertir les strings en dates
// Chaîne 'AAAA-MM-JJ' (navigateur) OU Date (superforms la convertit côté serveur)
const stringToDate = z.union([z.string(), z.date()]).pipe(z.coerce.date()).nullable().optional();
// ✅ Booléens de formulaire : voir booleanField (z.coerce.boolean transformait 'false' en true)
const stringToBoolean = booleanField();

//
// STEP 1 — IDENTITÉ
//

export const hostStep1Schema = z.object({
	firstName: z.string().min(1, 'Le prénom est obligatoire'),
	lastName: z.string().min(1, 'Le nom est obligatoire'),
	phone: phoneField(),
	email: emailField(),
	address: z.string().min(1, 'L’adresse est obligatoire'),
	birthDate: stringToDate,
	city: z.string().min(1, 'La ville est obligatoire'),
	postalCode: postalCodeField(),
	district: districtEnum.nullable().optional()
});

//
// STEP 2 — LOGEMENT
//

export const hostStep2Schema = z.object({
	space: z.coerce
		.number()
		.int()
		.min(10)
		.positive('L’espace doit être un nombre positif d’au moins 10 m²'),
	outdoor: z.enum(OUTDOOR_VALUES).default('NONE'),
	outsideDescription: z.string().optional().nullable(),
	hasAnimalsAtHome: stringToBoolean.default(false),
	numberOfCatsAtHome: z.coerce.number().int().min(0).nullable().optional(),
	numberOfDogsAtHome: z.coerce.number().int().min(0).nullable().optional(),
	otherAnimalsAtHome: z.string().nullable().optional(),
	// Composition du foyer (facultative)
	...householdShape,
	homeDescription: z.string().min(10, 'La description doit contenir au moins 10 caractères')
});

//
// STEP 3 — EXPÉRIENCE
//

export const hostStep3Schema = z.object({
	type: hostTypeEnum.nullable(),
	heal: healEnum,
	socialize: socializeEnum,
	car: stringToBoolean.default(false),
	babyFeeding: babyFeedingEnum
});

//
// STEP 4 — DISPONIBILITÉ
//

export const hostStep4Schema = z.object({
	// 🐱 type de chats acceptés
	catAdult: z.coerce.number().int().min(0).default(0),
	kittyAndKitten: stringToBoolean.default(false),
	kitten: z.coerce.number().int().min(0).default(0),

	// 🏠 présence dans le foyer
	presence: z.string().default(''),

	// 💬 motivation
	motivation: z.string().min(10, 'Merci d’expliquer votre motivation'),

	// 💬 message libre
	additionalMessage: z.string().optional()
});

//
// REFINEMENTS LOGIC
//

// Partial : la même logique sert au formulaire complet ET au schéma de mise à jour (champs facultatifs).
// Le type vient du schéma : un champ renommé devient une erreur TypeScript ici.
const hostFormRefinements = (
	data: Partial<z.infer<typeof hostFormSchemaBase>>,
	ctx: z.RefinementCtx
) => {
	// UN EXTÉRIEUR (balcon, terrasse, jardin) : on demande à quoi il ressemble
	if (data.outdoor && data.outdoor !== 'NONE' && !data.outsideDescription?.trim()) {
		ctx.addIssue({
			code: 'custom',
			path: ['outsideDescription'],
			message: 'Veuillez décrire votre extérieur'
		});
	}

	// VALIDATION ANIMAUX
	if (!data.hasAnimalsAtHome) return;

	if ((data.numberOfCatsAtHome ?? 0) < 0) {
		ctx.addIssue({
			code: 'custom',
			path: ['numberOfCatsAtHome'],
			message: 'Le nombre de chats doit être positif'
		});
	}

	if ((data.numberOfDogsAtHome ?? 0) < 0) {
		ctx.addIssue({
			code: 'custom',
			path: ['numberOfDogsAtHome'],
			message: 'Le nombre de chiens doit être positif'
		});
	}
};

//
// BASE SCHEMA (sans superRefine)
//

export const hostFormSchemaBase = z.object({
	...hostStep1Schema.shape,
	...hostStep2Schema.shape,
	...hostStep3Schema.shape,
	...hostStep4Schema.shape
});

//
// SCHEMA GLOBAL (avec refinements)
//

// Le formulaire public : + l'anti-spam (pas le schéma de mise à jour du dashboard)
export const hostFormSchema = hostFormSchemaBase.extend(spamShape).superRefine(hostFormRefinements);

//
// TYPES
//

export type HostIdentitySchema = z.infer<typeof hostStep1Schema>;

export type HostHousingSchema = z.infer<typeof hostStep2Schema>;

export type HostExperienceSchema = z.infer<typeof hostStep3Schema>;

export type HostAvailabilitySchema = z.infer<typeof hostStep4Schema>;

export type FormHostSchema = z.infer<typeof hostFormSchema>;

//
// UPDATE SCHEMA (partial + refinements)
//

export const updateHostSchema = hostFormSchemaBase
	.partial()
	.superRefine(hostFormRefinements)
	.extend({
		formId: z.string().uuid('ID invalide'),
		status: z.enum(['PENDING', 'APPROVED', 'REJECTED']).optional(),
		notes: z.string().optional(),
		assignedToId: z.string().uuid('ID invalide').optional().nullable()
	});

export type UpdateHostInput = z.infer<typeof updateHostSchema>;
