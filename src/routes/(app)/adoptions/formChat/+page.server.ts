// src/routes/(app)/adoptions/formChat/+page.server.ts
import { superValidate } from 'sveltekit-superforms';
import { zod4 } from 'sveltekit-superforms/adapters';
import { adoptionFormSchema } from '#lib/schemas/formShema/adoptionForm.ts';
import prisma from '#lib/server/prisma.ts';
import type { Actions, PageServerLoad } from './$types';
import { fail } from '@sveltejs/kit';
import { sendConfirmation } from '#lib/server/formConfirmation.ts';
import { publicFormLimit } from '#lib/server/security/rateLimit.ts';
import { isSpam, withoutSpamFields } from '#lib/server/forms/spam.ts';

export const load: PageServerLoad = async () => {
	return {
		form: await superValidate(zod4(adoptionFormSchema))
	};
};

export const actions: Actions = {
	default: async ({ request, getClientAddress }) => {
		const form = await superValidate(request, zod4(adoptionFormSchema));

		if (!form.valid) {
			return fail(400, { form });
		}
		// Un robot : faux succès, rien d'enregistré (lib/server/forms/spam.ts)
		if (isSpam(form.data, 'adoption')) return { form, success: true as const };
		// Trop d'envois depuis cette connexion (robot, ou double clic répété) : message clair
		const limited = publicFormLimit(getClientAddress(), 'adoption');
		if (limited) return fail(429, { form, message: limited });

		try {
			await prisma.form.create({
				data: {
					type: 'ADOPTION_FLEXIBLE',
					status: 'PENDING',
					email: form.data.email,
					data: withoutSpamFields(form.data)
				}
			});

			await sendConfirmation('ADOPTION_FLEXIBLE', form.data.email, form.data.firstName);
			return {
				form,
				success: true as const
			};
		} catch (error) {
			// Le détail reste dans le terminal du serveur, le visiteur reçoit un message simple
			console.error('Erreur enregistrement demande d’adoption (formulaire libre) :', error);

			return fail(500, {
				form,
				message: 'Votre demande n’a pas pu être envoyée. Réessayez dans quelques minutes.'
			});
		}
	}
};
