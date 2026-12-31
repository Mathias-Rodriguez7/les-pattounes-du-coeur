import { z } from 'zod';
import { householdShape } from '#lib/hosts/household.ts';
import { District, HostType, Heal, Socialize, BabyFeeding, ColabActivity } from '@prisma/client';
import { emailField, phoneField } from '#lib/schemas/fields.ts';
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
const colabActivityEnum = z
	.enum(Object.values(ColabActivity) as [string, ...string[]])
	.transform((val) => val as ColabActivity);

// ✅ Convertir les strings en dates
const stringToDate = z.string().pipe(z.coerce.date()).nullable().optional();

// ✅ Convertir les strings en booleans
const stringToBoolean = z
	.union([z.boolean(), z.enum(['true', 'false', 'on', 'off', ''])])
	.transform((v) => v === true || v === 'true' || v === 'on')
	.optional();

export const createHostSchema = z.object({
	// Statut
	type: hostTypeEnum.nullable(),
	actif: colabActivityEnum.default(ColabActivity.ACTIVE),
	breakStart: stringToDate.optional(),
	breakEnd: stringToDate.optional(),
	isAvailable: stringToBoolean.default(true),

	// PROFIL
	firstName: z.string().min(1, 'Le prénom est obligatoire'),
	lastName: z.string().min(1, 'Le nom est obligatoire'),
	birthDate: stringToDate,
	email: emailField(),
	phone: phoneField(),

	// Adresse
	address: z.string().min(1, 'L’adresse est obligatoire'),
	city: z.string().min(1, 'La ville est obligatoire'),
	postalCode: z.string().min(5, 'Code postal invalide'),
	district: districtEnum.nullable().optional(),

	// HOST - Domicile
	space: z.coerce
		.number()
		.int()
		.min(10)
		.positive('L’espace doit être un nombre positif d’au moins 10 m²'),
	outdoor: z.enum(OUTDOOR_VALUES).default('NONE'),
	isStockFeed: stringToBoolean.default(false),
	car: stringToBoolean.default(false),

	// Animaux
	hasAnimalsAtHome: stringToBoolean.default(false),
	numberOfCatsAtHome: z.coerce.number().int().min(0).nullable().optional(),
	numberOfDogsAtHome: z.coerce.number().int().min(0).nullable().optional(),
	otherAnimalsAtHome: z.string().nullable().optional(),

	// Composition du foyer (facultative : null = pas renseignée)
	...householdShape,

	// Capacités
	heal: healEnum,
	socialize: socializeEnum,
	babyFeeding: babyFeedingEnum,

	// Cat
	catAdult: z.coerce.number().int().min(0).default(0),
	kittyAndKitten: stringToBoolean.default(false),
	kitten: z.coerce.number().int().min(0).default(0),

	// Descriptions
	homeDescription: z.string().min(10, 'La description doit contenir au moins 10 caractères'),
	presence: z.string().default(''),
	outsideDescription: z.string().optional().nullable(),
	stopActivity: z.string().optional(),
	additionalInformation: z.string().optional().nullable()
});

export const updateHostSchema = createHostSchema.partial().extend({
	hostId: z.uuid('ID invalide')
});

// ✅ Types TypeScript corrects
export type CreateHostInput = z.infer<typeof createHostSchema>;
export type UpdateHostInput = z.infer<typeof updateHostSchema>;
