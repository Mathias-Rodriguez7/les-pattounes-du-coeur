import { superValidate } from 'sveltekit-superforms';
import { zod4 } from 'sveltekit-superforms/adapters';
import { QuickAdoptionFormSchema } from '#lib/schemas/formShema/quickAdoptionForm.ts';
import prisma from '#lib/server/prisma.ts';
import type { Actions, PageServerLoad } from './$types';
import { error, fail } from '@sveltejs/kit';
import { z } from 'zod';
import { getCatReferentId } from '#lib/server/forms/assignment.ts';
import { sendConfirmation } from '#lib/server/formConfirmation.ts';
import { publicFormLimit } from '#lib/server/security/rateLimit.ts';
import { isSpam, withoutSpamFields } from '#lib/server/forms/spam.ts';

export const load: PageServerLoad = async ({ params }) => {
	// Un id mal formé ferait planter PostgreSQL (colonne uuid) : on répond 404 avant
	if (!z.string().uuid().safeParse(params.id).success) error(404, 'Chat introuvable');

	// Seulement un chat visible ET encore à l'adoption, et seulement son nom
	const cat = await prisma.cat.findFirst({
		where: { id: params.id, isVisible: true, status: 'AVAILABLE' },
		// Réservé : la page le dit, sans formulaire
		select: { name: true, reservedAt: true }
	});
	if (!cat) error(404, 'Ce chat n’est plus à l’adoption');

	return {
		cat,
		catId: params.id,
		form: await superValidate(zod4(QuickAdoptionFormSchema))
	};
};

export const actions: Actions = {
	default: async ({ request, params, getClientAddress }) => {
		const form = await superValidate(request, zod4(QuickAdoptionFormSchema));

		if (!form.valid) {
			return fail(400, { form });
		}
		// Un robot : faux succès, rien d'enregistré (lib/server/forms/spam.ts)
		if (isSpam(form.data, 'adoption d’un chat')) return { form, success: true };
		// Trop d'envois depuis cette connexion (robot, ou double clic répété) : message clair
		const limited = publicFormLimit(getClientAddress(), 'adoption d’un chat');
		if (limited) return fail(429, { form, message: limited });

		// Le load l'a vérifié à l'affichage, mais le chat a pu être adopté entre-temps
		const cat = await prisma.cat.findFirst({
			where: { id: params.id, isVisible: true, status: 'AVAILABLE' },
			select: { id: true, reservedAt: true }
		});
		if (cat?.reservedAt) {
			return fail(400, {
				form,
				message:
					'Ce chat est réservé : une famille est en cours d’adoption. Découvrez les autres chats qui attendent une famille !'
			});
		}
		if (!cat) {
			return fail(400, {
				form,
				message:
					'Ce chat n’est plus à l’adoption. Découvrez les autres chats qui attendent une famille !'
			});
		}

		try {
			await prisma.form.create({
				data: {
					type: 'ADOPTION_SPECIFIC',
					status: 'PENDING',
					email: form.data.email,
					// Le chat, dans une vraie colonne (avant : il n'était enregistré nulle part)
					catId: cat.id,
					// La demande arrive directement chez la bénévole référente du chat
					assignedToId: await getCatReferentId(cat.id),
					data: withoutSpamFields(form.data)
				}
			});

			await sendConfirmation('ADOPTION_SPECIFIC', form.data.email, form.data.firstName);
			return { form, success: true };
		} catch (e) {
			// Le détail reste dans le terminal du serveur, le visiteur reçoit un message simple
			console.error('Erreur enregistrement demande d’adoption :', e);
			return fail(500, {
				form,
				message: 'Votre demande n’a pas pu être envoyée. Réessayez dans quelques minutes.'
			});
		}
	}
};
