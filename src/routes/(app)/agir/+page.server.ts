import { fail } from '@sveltejs/kit';
import { superValidate } from 'sveltekit-superforms';
import { zod4 } from 'sveltekit-superforms/adapters';
import { sosFormSchema } from '#lib/schemas/formShema/sosForm.ts';
import { hostFormSchema } from '#lib/schemas/formShema/hostForm.ts';
import { volunteerFormSchema } from '#lib/schemas/formShema/volunteerForm.ts';
import { colabPublicForm } from '#lib/schemas/formShema/colabForm.js';
import prisma from '#lib/server/prisma.ts';
import { FormStatus, FormType } from '@prisma/client';
import { sendLostCatEmail, sendSosAlertEmail } from '#lib/server/mailer.ts';
import { sendConfirmation } from '#lib/server/formConfirmation.ts';
import { consumeApplicationLink, knownPersonFromLink } from '#lib/server/forms/applicationLink.ts';
import { lostCatFormSchema } from '#lib/schemas/formShema/lostCatForm.ts';
import { SOS_ALERT_TYPES } from '#lib/constants/sos.ts';
import { publicFormLimit } from '#lib/server/security/rateLimit.ts';
import { isSpam, withoutSpamFields } from '#lib/server/forms/spam.ts';

/** Le message envoyé au visiteur quand l'enregistrement échoue (le détail reste dans les logs) */
const SAVE_ERROR = 'Votre demande n’a pas pu être envoyée. Réessayez dans quelques minutes.';

//
// 🧠 LOAD (initialisation des forms)
//

export const load = async ({ url }) => {
	// Le lien personnel envoyé par une admin (?formulaire=fa|benevole&lien=…) : le formulaire
	// arrive rempli avec ce que l'association sait déjà de la personne
	const form = url.searchParams.get('formulaire');
	const token = url.searchParams.get('lien');
	const knownHost = form === 'fa' ? await knownPersonFromLink(token, 'HOST') : null;
	const knownVolunteer = form === 'benevole' ? await knownPersonFromLink(token, 'VOLUNTEER') : null;

	const startOfYear = new Date(new Date().getFullYear(), 0, 1);

	const savedThisYear = await prisma.cat.count({
		where: {
			createdAt: {
				gte: startOfYear
			}
		}
	});

	return {
		savedThisYear,
		sosForm: await superValidate(zod4(sosFormSchema)),
		hostForm: knownHost
			? await superValidate(knownHost, zod4(hostFormSchema), { errors: false })
			: await superValidate(zod4(hostFormSchema)),
		volunteerForm: knownVolunteer
			? await superValidate(knownVolunteer, zod4(volunteerFormSchema), { errors: false })
			: await superValidate(zod4(volunteerFormSchema)),
		// Affichés à la place de l'étape « Vos coordonnées »
		knownHost,
		knownVolunteer,
		colabForm: await superValidate(zod4(colabPublicForm)),
		lostCatForm: await superValidate(zod4(lostCatFormSchema))
	};
};

export const actions = {
	//
	// 🚨 SOS : enregistré dans l'appli (page SOS, « À valider ») ET envoyé par e-mail à l'association,
	// puis un mail de confirmation à la personne
	//
	sos: async ({ request, getClientAddress }) => {
		const form = await superValidate(request, zod4(sosFormSchema));

		if (!form.valid) {
			return fail(400, { sosForm: form });
		}

		// Un robot (pot de miel rempli, ou envoi trop rapide) : on fait comme si tout allait bien,
		// sans rien envoyer (lui renvoyer une erreur lui apprendrait à contourner la protection)
		if (isSpam(form.data, 'SOS')) return { sosForm: form };
		// Trop d'envois depuis cette connexion (robot, ou double clic répété) : message clair
		const limited = publicFormLimit(getClientAddress(), 'SOS');
		if (limited) return fail(429, { sosForm: form, message: limited });

		// Les choix obligatoires sont vérifiés par le schéma ; ici, TypeScript le sait aussi
		const { alertType, catCount, danger, ...rest } = form.data;
		if (!alertType || !catCount || !danger) return fail(400, { sosForm: form });
		const alert = { ...rest, alertType, catCount, danger };

		// 1. Enregistré : il apparaît dans la page SOS, « À valider ». La catégorie sera choisie par la
		//    bénévole ; le type choisi par la personne reste lisible en tête de la description
		let saved = false;
		try {
			await prisma.sos.create({
				data: {
					source: 'WEBSITE',
					// À valider : une admin le vérifie avant qu'il parte dans le pool
					status: 'PENDING',
					reporters: {
						create: {
							firstName: alert.firstName,
							lastName: alert.lastName,
							phone: alert.phone,
							email: alert.email,
							source: 'WEBSITE'
						}
					},
					address: alert.address,
					city: alert.city,
					postalCode: alert.postalCode,
					// La position du téléphone, si la personne l'a partagée
					latitude: alert.latitude ?? null,
					longitude: alert.longitude ?? null,
					catCount,
					danger,
					seenSince: alert.seenSince ?? null,
					approachable: alert.approachable ? alert.approachable === 'yes' : null,
					description: `Type indiqué : ${SOS_ALERT_TYPES[alertType]}\n\n${alert.description}`
				}
			});
			saved = true;
		} catch (error) {
			// L'e-mail part quand même : le signalement n'est pas perdu
			console.error('Erreur enregistrement SOS :', error);
		}

		// 2. L'e-mail à l'association, comme avant
		try {
			await sendSosAlertEmail(alert);
		} catch (error) {
			// Le détail reste dans les logs ; le visiteur sait que son signalement n'est PAS parti
			console.error('Erreur envoi e-mail SOS :', error);
			// Enregistré malgré tout : l'association le verra dans la page SOS
			if (!saved) {
				return fail(500, {
					sosForm: form,
					message:
						'Votre signalement n’a pas pu être envoyé. Réessayez dans quelques minutes, ou écrivez-nous par email.'
				});
			}
		}

		// 3. La confirmation à la personne (un échec ne bloque rien : le signalement est parti)
		await sendConfirmation('SOS', alert.email, alert.firstName);
		return { sosForm: form };
	},

	//
	// 🔎 CHAT PERDU : un message aux Pattounes (rien dans l'outil) + la confirmation à la personne
	//
	lostCat: async ({ request, getClientAddress }) => {
		const form = await superValidate(request, zod4(lostCatFormSchema));
		if (!form.valid) return fail(400, { lostCatForm: form });
		if (isSpam(form.data, 'chat perdu')) return { lostCatForm: form };
		// Trop d'envois depuis cette connexion (robot, ou double clic répété) : message clair
		const limited = publicFormLimit(getClientAddress(), 'chat perdu');
		if (limited) return fail(429, { lostCatForm: form, message: limited });

		try {
			await sendLostCatEmail(form.data);
		} catch (error) {
			console.error('Erreur envoi e-mail chat perdu :', error);
			return fail(500, {
				lostCatForm: form,
				message:
					'Votre message n’a pas pu être envoyé. Réessayez dans quelques minutes, ou écrivez-nous par email.'
			});
		}
		await sendConfirmation('LOST_CAT', form.data.email, form.data.firstName);
		return { lostCatForm: form };
	},

	//
	// 🏠 HOST
	//
	host: async ({ request, getClientAddress }) => {
		const formData = await request.formData();
		const form = await superValidate(formData, zod4(hostFormSchema));

		// 🆕 Plus de console.log : ils écrivaient les données personnelles dans les logs
		if (!form.valid) {
			return fail(400, { hostForm: form });
		}
		if (isSpam(form.data, 'famille d’accueil')) return { hostForm: form };
		// Trop d'envois depuis cette connexion (robot, ou double clic répété) : message clair
		const limited = publicFormLimit(getClientAddress(), 'famille d’accueil');
		if (limited) return fail(429, { hostForm: form, message: limited });

		try {
			await prisma.form.create({
				data: {
					type: FormType.HOST,
					status: FormStatus.PENDING,
					email: form.data.email,
					data: withoutSpamFields(form.data)
				}
			});
		} catch (error) {
			console.error('Erreur enregistrement candidature FA :', error);
			// 🆕 Avant : l'erreur était avalée, et le visiteur voyait « Candidature envoyée »
			return fail(500, { hostForm: form, message: SAVE_ERROR });
		}

		await consumeApplicationLink(formData.get('lien'), 'HOST').catch((error) =>
			console.error('Lien de candidature non désactivé :', error)
		);
		await sendConfirmation('HOST', form.data.email, form.data.firstName);
		return { hostForm: form };
	},

	//
	// 🤝 VOLUNTEER
	//
	volunteer: async ({ request, getClientAddress }) => {
		const formData = await request.formData();
		const form = await superValidate(formData, zod4(volunteerFormSchema));

		if (!form.valid) {
			return fail(400, { volunteerForm: form });
		}
		if (isSpam(form.data, 'bénévole')) return { volunteerForm: form };
		// Trop d'envois depuis cette connexion (robot, ou double clic répété) : message clair
		const limited = publicFormLimit(getClientAddress(), 'bénévole');
		if (limited) return fail(429, { volunteerForm: form, message: limited });

		try {
			await prisma.form.create({
				data: {
					type: FormType.VOLUNTEER,
					status: FormStatus.PENDING,
					email: form.data.email,
					data: withoutSpamFields(form.data)
				}
			});
		} catch (error) {
			console.error('Erreur enregistrement candidature bénévole :', error);
			return fail(500, { volunteerForm: form, message: SAVE_ERROR });
		}

		await consumeApplicationLink(formData.get('lien'), 'VOLUNTEER').catch((error) =>
			console.error('Lien de candidature non désactivé :', error)
		);
		await sendConfirmation('VOLUNTEER', form.data.email, form.data.firstName);
		return { volunteerForm: form };
	},

	//
	// 🤝 COLAB
	//
	colab: async ({ request, getClientAddress }) => {
		const form = await superValidate(request, zod4(colabPublicForm));

		if (!form.valid) {
			return fail(400, { colabForm: form });
		}
		if (isSpam(form.data, 'partenariat')) return { colabForm: form };
		// Trop d'envois depuis cette connexion (robot, ou double clic répété) : message clair
		const limited = publicFormLimit(getClientAddress(), 'partenariat');
		if (limited) return fail(429, { colabForm: form, message: limited });

		try {
			await prisma.form.create({
				data: {
					type: FormType.COLAB,
					status: FormStatus.PENDING,
					email: form.data.email,
					data: withoutSpamFields(form.data)
				}
			});
		} catch (error) {
			console.error('Erreur enregistrement demande de partenariat :', error);
			return fail(500, { colabForm: form, message: SAVE_ERROR });
		}

		await sendConfirmation('COLAB', form.data.email, form.data.firstName);
		return { colabForm: form };
	}
};
