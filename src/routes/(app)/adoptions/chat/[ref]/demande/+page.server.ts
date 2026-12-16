import { superValidate } from 'sveltekit-superforms';
import { zod4 } from 'sveltekit-superforms/adapters';
import { QuickAdoptionFormSchema } from '#lib/schemas/formShema/quickAdoptionForm.ts';
import prisma from '#lib/server/prisma.ts';
import type { Actions, PageServerLoad } from './$types';
import { error, fail, redirect } from '@sveltejs/kit';
import { catParam, catRequestPath } from '#lib/cats/catParam.ts';
import { findCatByRef } from '#lib/server/cats/publicCat.ts';
import { getCatReferentId } from '#lib/server/forms/assignment.ts';
import { sendConfirmation } from '#lib/server/formConfirmation.ts';
import { publicFormLimit } from '#lib/server/security/rateLimit.ts';
import { isSpam, withoutSpamFields } from '#lib/server/forms/spam.ts';

// Le formulaire de demande pour un chat : /adoptions/chat/C2511004/demande
export const load: PageServerLoad = async ({ params }) => {
	// Seulement un chat visible ET encore à l'adoption, et seulement son nom
	const cat = await findCatByRef(params.ref, {
		id: true,
		catNumber: true,
		name: true,
		isVisible: true,
		status: true,
		// Réservé : la page le dit, sans formulaire
		reservedAt: true
	});
	if (!cat || !cat.isVisible || cat.status !== 'AVAILABLE') {
		error(404, 'Ce chat n’est plus à l’adoption');
	}
	// Minuscules ou identifiant : la bonne adresse, avec le numéro
	if (params.ref !== catParam(cat)) redirect(301, catRequestPath(cat));

	return {
		cat: { name: cat.name, reservedAt: cat.reservedAt, catNumber: cat.catNumber },
		catId: cat.id,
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
		const found = await findCatByRef(params.ref, {
			id: true,
			reservedAt: true,
			isVisible: true,
			status: true
		});
		const cat = found?.isVisible && found.status === 'AVAILABLE' ? found : null;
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
