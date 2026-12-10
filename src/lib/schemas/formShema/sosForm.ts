import { z } from 'zod';
import { spamShape } from '#lib/schemas/spam.ts';
import type { SosCatCount, SosDanger, SosSeenSince } from '@prisma/client';
import { emailField, phoneField } from '#lib/schemas/fields.ts';
import {
	SOS_ALERT_TYPES,
	SOS_CAT_COUNT,
	SOS_DANGER,
	SOS_SEEN_SINCE,
	type SosAlertType
} from '#lib/constants/sos.ts';

// Les valeurs autorisées viennent des constantes : impossible qu'elles divergent du formulaire
const alertTypes = Object.keys(SOS_ALERT_TYPES) as [SosAlertType, ...SosAlertType[]];

/**
 * Un choix obligatoire (pastilles) qui démarre VIDE. ⚠️ Un simple z.enum() prend la première
 * valeur par défaut avec superforms : un choix oublié passerait sans erreur (« 1 chat »…).
 * Vide = null, refusé par le refine.
 */
const requiredChoice = <const T extends readonly [string, ...string[]]>(
	values: T,
	message: string
) =>
	z
		.enum(values, message)
		.nullable()
		.refine((value) => value !== null, message);

// Les valeurs viennent des libellés de l'appli (mêmes clés que les énumérations Prisma, vérifié
// par `satisfies Record<…>` dans constants/sos.ts)
const keysOf = <K extends string>(labels: Record<K, string>) => Object.keys(labels) as [K, ...K[]];

export const sosFormSchema = z.object({
	// Ce que la personne voit
	alertType: requiredChoice(alertTypes, 'Choisissez un type de signalement'),
	catCount: requiredChoice(keysOf<SosCatCount>(SOS_CAT_COUNT), 'Combien de chats ?'),
	danger: requiredChoice(keysOf<SosDanger>(SOS_DANGER), 'Le chat est-il en danger immédiat ?'),
	seenSince: z.enum(keysOf<SosSeenSince>(SOS_SEEN_SINCE)).optional(),
	// « oui » / « non » : des pastilles, comme les autres choix
	approachable: z.enum(['yes', 'no']).optional(),
	description: z.string().trim().min(10, 'Décrivez la situation').max(5000, 'Max 5 000 caractères'),

	// Où : la rue (ou un lieu-dit), la ville et le code postal (pour repérer le hors secteur),
	// et la position du téléphone si la personne l'a partagée
	address: z.string().trim().min(5, "L'adresse est requise").max(500),
	city: z.string().trim().min(2, 'La ville est requise').max(100),
	postalCode: z
		.string()
		.trim()
		.regex(/^\d{5}$/, 'Code postal requis (5 chiffres)'),
	latitude: z.number().min(-90).max(90).optional(),
	longitude: z.number().min(-180).max(180).optional(),

	// La personne qui signale
	lastName: z.string().trim().min(2, 'Le nom doit contenir au moins 2 caractères'),
	firstName: z.string().trim().min(2, 'Le prénom doit contenir au moins 2 caractères'),
	phone: phoneField(),
	email: emailField("L'email n'est pas valide"),

	// Anti-spam : pot de miel et délai (composant SpamTrap, lib/server/forms/spam.ts)
	...spamShape
});

export type SosFormData = z.infer<typeof sosFormSchema>;
