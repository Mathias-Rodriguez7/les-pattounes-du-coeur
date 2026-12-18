import { fail } from '@sveltejs/kit';
import { superValidate } from 'sveltekit-superforms';
import { zod4 } from 'sveltekit-superforms/adapters';
import { materialDonationFormSchema } from '#lib/schemas/formShema/materialDonationForm.ts';
import { sendMaterialDonationEmail } from '#lib/server/mailer.ts';
import { sendConfirmation } from '#lib/server/formConfirmation.ts';
import { publicFormLimit } from '#lib/server/security/rateLimit.ts';
import { isSpam } from '#lib/server/forms/spam.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async () => ({
	materialDonationForm: await superValidate(zod4(materialDonationFormSchema))
});

export const actions: Actions = {
	//
	// 📦 DON DE MATÉRIEL : un message aux Pattounes (rien dans l'outil) + la confirmation à la personne
	//
	materialDonation: async ({ request, getClientAddress }) => {
		const form = await superValidate(request, zod4(materialDonationFormSchema));
		if (!form.valid) return fail(400, { materialDonationForm: form });
		// Un robot (pot de miel rempli, ou envoi trop rapide) : on fait comme si tout allait bien
		if (isSpam(form.data, 'don de matériel')) return { materialDonationForm: form };
		// Trop d'envois depuis cette connexion (robot, ou double clic répété) : message clair
		const limited = publicFormLimit(getClientAddress(), 'don de matériel');
		if (limited) return fail(429, { materialDonationForm: form, message: limited });

		const { items, handover, city, firstName, lastName, email, phone } = form.data;
		try {
			await sendMaterialDonationEmail({
				items,
				handover,
				city,
				firstName,
				lastName,
				email,
				phone
			});
		} catch (error) {
			console.error('Erreur envoi e-mail don de matériel :', error);
			return fail(500, {
				materialDonationForm: form,
				message:
					'Votre message n’a pas pu être envoyé. Réessayez dans quelques minutes, ou écrivez-nous par email.'
			});
		}
		await sendConfirmation('MATERIAL_DONATION', email, firstName);
		return { materialDonationForm: form };
	}
};
