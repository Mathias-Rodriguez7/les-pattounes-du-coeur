import { z } from 'zod';
import { spamShape } from '#lib/schemas/spam.ts';
import { emailField, phoneField } from '#lib/schemas/fields.ts';

// « J'ai perdu mon chat » (site public) : un message envoyé aux Pattounes, rien dans l'outil
export const lostCatFormSchema = z.object({
	// Le chat
	catName: z.string().trim().max(100).optional(),
	// 'AAAA-MM-JJ' (le DatePicker) ; pas dans le futur
	lostAt: z
		.string()
		.regex(/^\d{4}-\d{2}-\d{2}$/, 'Indiquez la date')
		.refine((day) => new Date(day) <= new Date(), 'La date ne peut pas être dans le futur'),
	description: z
		.string()
		.trim()
		.min(10, 'Décrivez votre chat (couleur, signes particuliers…)')
		.max(3000, 'Max 3 000 caractères'),
	identification: z.string().trim().max(50).optional(),

	// Où il a été perdu
	city: z.string().trim().min(2, 'La ville est requise').max(100),
	postalCode: z
		.string()
		.trim()
		.regex(/^\d{5}$/, 'Code postal requis (5 chiffres)'),

	// La personne
	firstName: z.string().trim().min(2, 'Le prénom doit contenir au moins 2 caractères'),
	lastName: z.string().trim().min(2, 'Le nom doit contenir au moins 2 caractères'),
	phone: phoneField(),
	email: emailField("L'email n'est pas valide"),

	// Anti-spam : pot de miel et délai (composant SpamTrap, lib/server/forms/spam.ts)
	...spamShape
});
