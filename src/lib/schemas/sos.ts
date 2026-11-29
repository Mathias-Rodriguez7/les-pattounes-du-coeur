import { z } from 'zod';
import {
	SosCatCount,
	SosCategory,
	SosDanger,
	SosDismissReason,
	SosSeenSince
} from '@prisma/client';
import { emailField } from '#lib/schemas/fields.ts';
import {
	coordinatesMessage,
	emptyToNull,
	optionalText,
	placeShape,
	withBothCoordinates
} from '#lib/schemas/place.ts';

// Format « AAAA-MM-JJ », celui que renvoie le DatePicker
const dayField = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date invalide');

/** Les réponses qui aident à trier (facultatives dans l'outil) */
const triageShape = {
	catCount: z.preprocess(emptyToNull, z.enum(SosCatCount).nullish()),
	danger: z.preprocess(emptyToNull, z.enum(SosDanger).nullish()),
	seenSince: z.preprocess(emptyToNull, z.enum(SosSeenSince).nullish()),
	// « true » / « false » ; vide : on ne sait pas
	approachable: z.preprocess(
		(value) => (value === 'true' ? true : value === 'false' ? false : null),
		z.boolean().nullable()
	)
};

/** Une personne qui signale (à la création du SOS, ou ajoutée ensuite) */
const reporterShape = {
	reporterFirstName: z.string().trim().min(1, 'Le prénom est obligatoire').max(100),
	reporterLastName: z.string().trim().min(1, 'Le nom est obligatoire').max(100),
	reporterPhone: optionalText(30),
	reporterEmail: z.preprocess(emptyToNull, emailField().nullish())
};

const withContact = <T extends { reporterPhone?: string | null; reporterEmail?: string | null }>(
	data: T
) => !!data.reporterPhone || !!data.reporterEmail;
const contactMessage = {
	message: 'Un téléphone ou un email est obligatoire',
	path: ['reporterPhone']
};

/** Un SOS saisi à la main (téléphone, mail…) : comme ceux du site, il attend la validation
 *  d'une admin */
export const createSosSchema = z
	.object({
		source: z.enum(['PHONE', 'EMAIL', 'OTHER'], 'Choisissez la provenance'),
		reportedAt: dayField,
		...reporterShape,
		description: optionalText(5000),
		category: z.preprocess(emptyToNull, z.enum(SosCategory).nullish()),
		...triageShape,
		...placeShape
	})
	.refine(withBothCoordinates, coordinatesMessage)
	.refine(withContact, contactMessage);

/** Modifier un SOS : le titre, la date, le signalement, le lieu (celle qui le traite, ou l'admin).
 *  Les personnes qui signalent se modifient à part (sosReporterSchema). */
export const updateSosSchema = z
	.object({
		sosId: z.uuid('SOS invalide'),
		// Vide : le titre suit l'adresse
		title: optionalText(200),
		reportedAt: dayField,
		category: z.preprocess(emptyToNull, z.enum(SosCategory).nullish()),
		description: optionalText(5000),
		...triageShape,
		...placeShape
	})
	.refine(withBothCoordinates, coordinatesMessage);

/** Ajouter une personne qui signale (reporterId vide) ou la modifier */
export const sosReporterSchema = z
	.object({
		sosId: z.uuid('SOS invalide'),
		reporterId: z.preprocess(emptyToNull, z.uuid().nullish()),
		source: z.enum(['WEBSITE', 'PHONE', 'EMAIL', 'OTHER'], 'Choisissez la provenance'),
		reportedAt: dayField,
		...reporterShape
	})
	.refine(withContact, contactMessage);

export const sosReporterIdSchema = z.object({
	sosId: z.uuid('SOS invalide'),
	reporterId: z.uuid('Personne invalide')
});

/** Lier deux SOS (le même endroit), ou fondre un SOS à valider dans un autre (le même SOS) */
export const sosPairSchema = z.object({
	sosId: z.uuid('SOS invalide'),
	otherId: z.uuid('Choisissez un SOS')
});

export const sosIdSchema = z.object({ sosId: z.uuid('SOS invalide') });

/** Confier un SOS à une autre bénévole (admin) */
export const assignSosSchema = z.object({
	sosId: z.uuid('SOS invalide'),
	volunteerId: z.uuid('Choisissez une bénévole')
});

/** Ajouter ou retirer une bénévole en renfort sur un SOS (admin) */
export const sosHelperSchema = z.object({
	sosId: z.uuid('SOS invalide'),
	volunteerId: z.uuid('Choisissez une bénévole')
});

/** Classer sans suite : la raison est obligatoire, la note facultative */
export const dismissSosSchema = z.object({
	sosId: z.uuid('SOS invalide'),
	dismissReason: z.enum(SosDismissReason, 'Choisissez un motif'),
	dismissNote: optionalText(2000)
});

/** Rattacher un chat qui existe déjà à un SOS (ou l'en détacher : sosId vide) */
export const linkCatSosSchema = z.object({
	catId: z.uuid('Chat invalide'),
	sosId: z.preprocess(emptyToNull, z.uuid('SOS invalide').nullish())
});

export type CreateSosInput = z.infer<typeof createSosSchema>;
