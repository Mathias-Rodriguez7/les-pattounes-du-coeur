import { z } from 'zod';
import { spamShape } from '#lib/schemas/spam.ts';
import { emailField, phoneField } from '#lib/schemas/fields.ts';

// « Donner du matériel » (page Nous soutenir) : un message envoyé aux Pattounes, rien dans l'outil
export const materialDonationFormSchema = z.object({
	// Ce que la personne donne
	items: z
		.string()
		.trim()
		.min(5, 'Dites-nous ce que vous souhaitez donner')
		.max(2000, 'Max 2 000 caractères'),
	handover: z.enum(['depot', 'collecte'], 'Choisissez comment nous le remettre'),
	city: z.string().trim().min(2, 'La ville est requise').max(100),

	// La personne (le téléphone est facultatif)
	firstName: z.string().trim().min(2, 'Le prénom doit contenir au moins 2 caractères'),
	lastName: z.string().trim().min(2, 'Le nom doit contenir au moins 2 caractères'),
	email: emailField('L’email n’est pas valide'),
	phone: z.preprocess(
		(value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
		phoneField().optional()
	),

	// Anti-spam : pot de miel et délai (composant SpamTrap, lib/server/forms/spam.ts)
	...spamShape
});

export type MaterialDonationForm = z.infer<typeof materialDonationFormSchema>;
