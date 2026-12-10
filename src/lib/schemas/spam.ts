import { z } from 'zod';

// Les deux champs anti-spam des formulaires publics (composant SpamTrap, vérifiés par
// lib/server/forms/spam.ts). À ajouter à chaque schéma : ...spamShape
export const spamShape = {
	// Le « pot de miel » : invisible pour un humain, rempli par les robots
	website: z.string().optional(),
	// Le temps passé sur le formulaire (ms), mesuré par le navigateur. Absent sans JavaScript
	fillMs: z.coerce.number().optional()
};
