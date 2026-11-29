import { sendFormConfirmationEmail } from '#lib/server/mailer.ts';
import type { ConfirmationKind } from '#lib/constants/formConfirmations.ts';

/**
 * Le mail de confirmation après un formulaire du site public. S'il ne part pas, la demande est
 * quand même enregistrée : on le note dans les logs, et la personne voit l'écran de remerciement.
 */
export async function sendConfirmation(kind: ConfirmationKind, to: string, firstName: string) {
	try {
		await sendFormConfirmationEmail({ to, firstName, kind });
	} catch (error) {
		console.error(`Erreur envoi confirmation (${kind}) :`, error);
	}
}
