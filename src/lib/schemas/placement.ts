import { z } from 'zod';
import { PlacementType } from '@prisma/client';

// Les formulaires des placements : proposer, faire avancer une étape, corriger les dates.
// Un champ date vide ('') devient null ; sinon « AAAA-MM-JJ » (le DatePicker)

const emptyToNull = (value: unknown) => (value === '' || value === undefined ? null : value);
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date invalide');
const optionalDay = z.preprocess(emptyToNull, day.nullable());

/**
 * Proposer un chat à une ou plusieurs FA, avec le type du placement.
 * replacesId : un relais proposé pendant la pause de ce placement classique
 */
export const proposePlacementSchema = z.object({
	catId: z.uuid('Chat invalide'),
	hostIds: z.array(z.uuid('FA invalide')).min(1, 'Choisissez au moins une FA'),
	type: z.enum(PlacementType, 'Choisissez classique ou relais'),
	replacesId: z.preprocess(emptyToNull, z.uuid('Placement invalide').nullable())
});

/** Une action sur un placement (accepter, refuser, reprendre, terminer…) */
export const placementIdSchema = z.object({ placementId: z.uuid('Placement invalide') });

/** « Le chat est arrivé » : la date d'arrivée (aujourd'hui par défaut) */
export const arrivePlacementSchema = placementIdSchema.extend({ date: day });

/** « Mettre en pause » : la pause (le relais se propose ensuite, comme un placement) */
export const pausePlacementSchema = placementIdSchema
	.extend({
		pauseStart: day,
		pauseEnd: optionalDay
	})
	.refine((data) => !data.pauseEnd || data.pauseEnd >= data.pauseStart, {
		message: 'Le retour vient après le début de la pause',
		path: ['pauseEnd']
	});

/** Corriger un placement : son type (avant l'arrivée du chat) ou ses dates */
export const editPlacementSchema = placementIdSchema
	.extend({
		type: z.preprocess(emptyToNull, z.enum(PlacementType).nullable()),
		startDate: optionalDay,
		endDate: optionalDay
	})
	.refine((data) => !data.startDate || !data.endDate || data.endDate >= data.startDate, {
		message: 'La date de fin doit être postérieure à la date de début',
		path: ['endDate']
	});

export type ProposePlacementInput = z.infer<typeof proposePlacementSchema>;
export type PausePlacementInput = z.infer<typeof pausePlacementSchema>;
export type EditPlacementInput = z.infer<typeof editPlacementSchema>;
