import { z } from 'zod';
import { SexCat, CatStatus, HairLength, Vaccinate } from '@prisma/client';
import { booleanField, outdoorNeedField, triStateField } from '#lib/schemas/fields.ts';
import { CAT_DATE_MESSAGE, isWithinCatYears } from '#lib/utils/dateLimits.ts';

const sexEnum = z
	.enum(Object.values(SexCat) as [string, ...string[]])
	.transform((val) => val as SexCat);

const catStatusEnum = z
	.enum(Object.values(CatStatus) as [string, ...string[]])
	.transform((val) => val as CatStatus);

// Facultatifs (comme le formulaire l'annonce) : une liste laissée sur « Sélectionner… »
// arrive vide (null) et ne doit pas bloquer la création ni la modification du chat
const hairLengthEnum = z
	.enum(Object.values(HairLength) as [string, ...string[]])
	.transform((val) => val as HairLength)
	.nullable()
	.optional();

const vaccinateEnum = z
	.enum(Object.values(Vaccinate) as [string, ...string[]])
	.transform((val) => val as Vaccinate)
	.nullable()
	.optional();

// ✅ Validation stricte du catNumber : C + AA(01-99) + MM(01-12) + NNN(001-999)
const NUMBER_BODY = '([0-9][1-9]|[1-9]0)(0[1-9]|1[0-2])(00[1-9]|0[1-9][0-9]|[1-9][0-9]{2})';
export const catNumberRegex = new RegExp(`^C${NUMBER_BODY}$`);
export const CAT_NUMBER_FORMAT_MESSAGE = 'Format attendu : C + AA + MM + NNN (ex. : C2509026)';
// Un chat libre : le même format, avec un L (L + AA + MM + NNN)
export const freeCatNumberRegex = new RegExp(`^L${NUMBER_BODY}$`);
export const FREE_CAT_NUMBER_FORMAT_MESSAGE = 'Format attendu : L + AA + MM + NNN (ex. : L2601001)';

// ✅ Convertir les strings en dates
const stringToDate = z.string().pipe(z.coerce.date()).nullable().optional();

// ✅ Booléens de formulaire : voir booleanField (z.coerce.boolean transformait 'false' en true)
const stringToBoolean = booleanField();

export const createCatSchema = z.object({
	catNumber: z
		.string()
		.min(1, 'Le numéro de suivi est obligatoire')
		.regex(catNumberRegex, CAT_NUMBER_FORMAT_MESSAGE),

	name: z.string().trim().optional().nullable(),
	sex: sexEnum,
	// Pas plus de 40 ans en arrière (une date de 1925 faisait planter la page : signalement n°8)
	birthDate: stringToDate.refine(isWithinCatYears, CAT_DATE_MESSAGE),
	status: catStatusEnum,

	color: z.string().trim().optional().nullable(),
	hairLength: hairLengthEnum,
	origin: z.string().trim().optional().nullable(),

	// Compatibilités
	// Oui / Non / Non renseigné : un chaton d'un mois n'est pas « incompatible » avec tout
	isOkDog: triStateField(),
	isOkCat: triStateField(),
	isOkChild: triStateField(),
	// Ce dont il a besoin dehors : aucun, balcon ou terrasse, jardin (ou non renseigné)
	outdoorNeed: outdoorNeedField(),

	// Santé
	vaccinate: vaccinateEnum,
	isFivTest: stringToBoolean.default(false),
	isDeworming: stringToBoolean.default(false),
	isSterilize: stringToBoolean.default(false),
	isAlreadySterilized: stringToBoolean.default(false),
	isIdentify: stringToBoolean.default(false),
	chipId: z.string().trim().optional().nullable(),

	// Visibilité
	isVisible: stringToBoolean.default(false),

	description: z.string().trim().optional().nullable()
});

export const updateCatSchema = createCatSchema.partial().extend({
	catNumber: createCatSchema.shape.catNumber // catNumber reste obligatoire même en update
});

export type CreateCatInput = z.infer<typeof createCatSchema>;
export type UpdateCatInput = z.infer<typeof updateCatSchema>;
