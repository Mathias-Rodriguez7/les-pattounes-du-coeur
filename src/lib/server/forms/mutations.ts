import { isAdminLevel } from '#lib/volunteers/adminRole.ts';
import prisma from '#lib/server/prisma.ts';
import { OPEN_FORM_STATUSES, decisionDate } from '#lib/constants/forms.ts';
import { FormType } from '@prisma/client';
import {
	updateAdoptionFormSchema,
	type UpdateAdoptionFormInput
} from '#lib/schemas/formShema/adoptionForm.ts';
import {
	updateVolunteerSchema,
	type UpdateVolunteerInput
} from '#lib/schemas/formShema/volunteerForm.ts';
import { updateHostSchema, type UpdateHostInput } from '#lib/schemas/formShema/hostForm.ts';
import { updateColabSchema, type UpdateColabInput } from '#lib/schemas/formShema/colabForm.ts';
import {
	canAssignForm,
	canManageForm,
	MULTI_ASSIGNEE_FORM_TYPES
} from '#lib/server/permissions/form.ts';
import { z } from 'zod';
import { zodFieldErrors } from '#lib/utils/zodErrors.ts';
import { hasAdminRole } from '#lib/server/permissions/roles.ts';
import { applyHostRules } from '#lib/hosts/rules.ts';
import { applyVolunteerRules } from '#lib/volunteers/rules.ts';
import { applyAdoptionRules } from '#lib/adoptions/rules.ts';
import { hasPlaceholder } from '#lib/adoptions/rejectMessage.ts';
import { sendAdoptionRejectedEmail } from '#lib/server/mailer.ts';

// 🎯 Union type (utilise les types)
type UpdateFormInput =
	UpdateAdoptionFormInput | UpdateVolunteerInput | UpdateHostInput | UpdateColabInput;

// 🔧 Map les schemas selon le type de form
const SCHEMA_MAP = {
	[FormType.ADOPTION_SPECIFIC]: updateAdoptionFormSchema,
	[FormType.ADOPTION_FLEXIBLE]: updateAdoptionFormSchema,
	[FormType.VOLUNTEER]: updateVolunteerSchema,
	[FormType.HOST]: updateHostSchema,
	[FormType.COLAB]: updateColabSchema,
	[FormType.OTHER]: updateVolunteerSchema
} as const;

function convertFormData(formData: FormData): Record<string, string | boolean | null> {
	const data: Record<string, string | boolean | null> = {};

	for (const [key, value] of formData.entries()) {
		// Gérer les checkboxes et booleans
		if (value === 'on' || value === 'true') {
			data[key] = true;
		} else if (value === 'false') {
			data[key] = false;
		} else if (value === '' || value === null) {
			data[key] = null;
		} else {
			data[key] = value as string;
		}
	}

	return data;
}

interface UpdateFormResponse {
	success: boolean;
	message?: string;
	data?: object;
	error: string;
	errors: Record<string, string[]>;
}

export async function updateForm({
	request,
	locals
}: {
	request: Request;
	locals: App.Locals;
}): Promise<UpdateFormResponse> {
	if (!locals.user) {
		return {
			success: false,
			error: 'Non authentifié',
			errors: {}
		};
	}

	try {
		const formData = await request.formData();
		const data = convertFormData(formData);

		const formId = data.formId as string;

		if (!formId) {
			return {
				success: false,
				error: 'ID du formulaire manquant',
				errors: {}
			};
		}

		// 🔍 Récupérer le formulaire existant
		const existingForm = await prisma.form.findUnique({
			where: { id: formId }
		});

		if (!existingForm) {
			return {
				success: false,
				error: 'Formulaire non trouvé',
				errors: {}
			};
		}

		// ✅ VÉRIFICATION D'AUTORISATION : admin, bénévole assignée, ou bénévole du chat
		const isAdmin = hasAdminRole(locals.user);
		if (!(await canManageForm(locals.user, existingForm))) {
			return {
				success: false,
				error: 'Non autorisé à modifier ce formulaire',
				errors: {}
			};
		}

		// 🎯 Récupérer le bon schema selon le type
		const schema = SCHEMA_MAP[existingForm.type as FormType];

		if (!schema) {
			return {
				success: false,
				error: `Pas de schéma de validation pour le type ${existingForm.type}`,
				errors: {}
			};
		}

		// ✅ Valider les données
		const result = schema.safeParse(data);

		if (!result.success) {
			console.error('❌ ERREUR VALIDATION:', zodFieldErrors(result.error));
			return {
				success: false,
				error: 'Erreur de validation',
				errors: zodFieldErrors(result.error) as Record<string, string[]>
			};
		}

		const validatedData = result.data as UpdateFormInput;

		// 🔄 Préparer les données de mise à jour
		const updateData: Record<string, unknown> = {};

		// ⚠️ SEUL LES ADMIN PEUVENT MODIFIER status, assignedToId
		if (isAdmin) {
			if ('status' in validatedData && validatedData.status !== undefined) {
				updateData.status = validatedData.status;
				// La date de décision ne bouge que si le statut change vraiment
				if (validatedData.status !== existingForm.status) {
					updateData.decidedAt = decisionDate(validatedData.status);
				}
			}
			if ('assignedToId' in validatedData && validatedData.assignedToId !== undefined) {
				updateData.assignedToId = validatedData.assignedToId;
			}
		}

		// ✅ TOUT LE MONDE PEUT MODIFIER email ET notes
		if ('email' in validatedData && validatedData.email !== undefined) {
			updateData.email = validatedData.email;
		}
		if ('notes' in validatedData && validatedData.notes !== undefined) {
			updateData.notes = validatedData.notes;
		}

		// ✅ Extraire les données spécifiques au formulaire (data JSON)
		const dataFields: Record<string, unknown> = {};
		const reservedFields = ['formId', 'status', 'email', 'notes', 'assignedToId', 'catId'];

		Object.entries(validatedData).forEach(([key, value]) => {
			if (!reservedFields.includes(key) && value !== undefined) {
				dataFields[key] = value;
			}
		});

		// Fusionner avec les données existantes (voir les rules.ts de hosts, volunteers et adoptions)
		if (Object.keys(dataFields).length > 0) {
			// Les règles du bon type de demande (une case décochée efface ce qui en dépend)
			const RULES: Partial<Record<FormType, <T extends Record<string, unknown>>(data: T) => T>> = {
				HOST: applyHostRules,
				VOLUNTEER: applyVolunteerRules,
				ADOPTION_SPECIFIC: applyAdoptionRules,
				ADOPTION_FLEXIBLE: applyAdoptionRules
			};
			const applyRules = RULES[existingForm.type] ?? (<T>(data: T) => data);
			updateData.data = {
				...((existingForm.data as Record<string, unknown>) ?? {}),
				...applyRules(dataFields)
			};
		}

		// 📝 Mettre à jour le formulaire
		const updatedForm = await prisma.form.update({
			where: { id: formId },
			data: updateData,
			include: {
				assignedTo: {
					include: {
						profil: {
							select: {
								firstName: true,
								lastName: true
							}
						}
					}
				}
			}
		});

		return {
			success: true,
			message: 'Formulaire mis à jour',
			data: updatedForm,
			error: '',
			errors: {}
		};
	} catch (error) {
		console.error('❌ ERREUR UPDATE FORM:', error);
		return {
			success: false,
			error: 'Erreur lors de la mise à jour du formulaire',
			errors: {}
		};
	}
}

export async function assignVolunteer({
	request,
	locals
}: {
	request: Request;
	locals: App.Locals;
}) {
	if (!locals.user) {
		return { success: false, error: 'Non autorisé' };
	}

	const formData = await request.formData();
	const formId = formData.get('formId')?.toString();
	const volunteerIdRaw = formData.get('volunteerId')?.toString();
	const volunteerId = volunteerIdRaw ? volunteerIdRaw : null;

	// Un id mal formé ferait planter PostgreSQL (colonne uuid)
	if (!formId || !z.string().uuid().safeParse(formId).success) {
		return { success: false, error: 'Formulaire manquant' };
	}
	if (volunteerId && !z.string().uuid().safeParse(volunteerId).success) {
		return { success: false, error: 'Bénévole invalide' };
	}

	const form = await prisma.form.findUnique({
		where: { id: formId },
		select: { type: true, assignedToId: true }
	});
	if (!form) {
		return { success: false, error: 'Formulaire introuvable' };
	}

	// Admin : tout. Demande libre : celle qui l'a la passe ; à personne, chacune la prend pour elle
	if (!canAssignForm(locals.user, form, volunteerId)) {
		return { success: false, error: 'Vous n’êtes pas autorisée à assigner cette demande' };
	}

	// Vérifier que le bénévole cible existe si on en assigne un
	if (volunteerId) {
		const exists = await prisma.volunteer.findUnique({
			where: { id: volunteerId },
			select: { id: true }
		});
		if (!exists) {
			return { success: false, error: 'Bénévole introuvable' };
		}
	}

	const updatedForm = await prisma.form.update({
		where: { id: formId },
		data: { assignedToId: volunteerId },
		include: {
			assignedTo: {
				include: {
					profil: { select: { firstName: true, lastName: true } }
				}
			}
		}
	});

	return { success: true, form: updatedForm, message: 'Bénévole assigné' };
}

// ==========================================
// REFUSER une demande d'adoption (avec la raison)
// Ouvert à toute personne qui peut traiter la demande (pas seulement l'admin) :
// la bénévole du chat doit pouvoir dire non, en expliquant pourquoi.
// ==========================================
const rejectFormSchema = z.object({
	formId: z.uuid('Demande invalide'),
	// La raison : une note INTERNE, pour l'équipe
	reason: z
		.string()
		.trim()
		.min(1, 'Indiquez la raison du refus')
		.max(500, '500 caractères maximum'),
	// Le message : envoyé par email à l'adoptant
	message: z
		.string()
		.trim()
		.min(20, 'Écrivez le message envoyé à l’adoptant')
		.max(3000, '3000 caractères maximum')
		.refine((text) => !hasPlaceholder(text), 'Complétez le passage entre crochets')
});

export async function rejectForm({ request, locals }: { request: Request; locals: App.Locals }) {
	if (!locals.user) return { success: false, error: 'Non authentifié' };

	const parsed = rejectFormSchema.safeParse(Object.fromEntries(await request.formData()));
	if (!parsed.success) {
		return {
			success: false,
			error: 'Erreur de validation',
			errors: zodFieldErrors(parsed.error)
		};
	}
	const { formId, reason, message } = parsed.data;

	const form = await prisma.form.findUnique({
		where: { id: formId },
		select: {
			type: true,
			status: true,
			notes: true,
			assignedToId: true,
			catId: true,
			email: true,
			assignees: { select: { volunteerId: true } }
		}
	});
	// Une demande d'adoption, ou une candidature bénévole / famille d'accueil
	const isApplication = form?.type === 'VOLUNTEER' || form?.type === 'HOST';
	if (!form || !(form.type.startsWith('ADOPTION') || isApplication)) {
		return { success: false, error: 'Demande introuvable' };
	}
	const assigneeIds = form.assignees.map((assignee) => assignee.volunteerId);
	if (!(await canManageForm(locals.user, { ...form, assigneeIds }))) {
		return { success: false, error: 'Vous n’êtes pas autorisée à traiter cette demande' };
	}
	// Une demande acceptée l'a été par une adoption : on ne la refuse pas après coup
	if (!OPEN_FORM_STATUSES.includes(form.status)) {
		return { success: false, error: 'Cette demande a déjà été traitée' };
	}
	// Une candidature déjà invitée : c'est l'invitation qu'on annule (page Bénévoles ou FA)
	if (isApplication && (await prisma.invitation.count({ where: { formId } })) > 0) {
		return {
			success: false,
			error: 'Une invitation est partie : annulez-la depuis la page Bénévoles ou Familles d’accueil'
		};
	}

	// Une demande d'adoption : l'email part au nom de la gestionnaire (« Répondre » lui écrit).
	// Une candidature bénévole ou FA : au nom de l'association (signalement n°31).
	// Un email qui échoue ne bloque pas le refus : on le note, et on le dit.
	const volunteer = {
		name: `${locals.user.profil.firstName} ${locals.user.profil.lastName}`,
		email: locals.user.profil.email
	};
	let emailSent = true;
	try {
		await sendAdoptionRejectedEmail({
			to: form.email,
			message,
			volunteer: isApplication ? null : volunteer,
			subject: isApplication ? 'Votre candidature' : 'Votre demande d’adoption'
		});
	} catch (error) {
		console.error('❌ Email de refus non envoyé :', error);
		emailSent = false;
	}

	// La raison et le sort de l'email s'AJOUTENT aux notes existantes, datés
	const today = new Date().toLocaleDateString('fr-FR', { timeZone: 'Europe/Paris' });
	const emailNote = emailSent
		? `Email de refus envoyé par ${volunteer.name}.`
		: `⚠️ Email de refus non envoyé : prévenir ${isApplication ? 'la personne' : 'l’adoptant'}.`;
	await prisma.form.update({
		where: { id: formId },
		data: {
			status: 'REJECTED',
			decidedAt: new Date(),
			notes: [form.notes, `Refusée le ${today} : ${reason}`, emailNote].filter(Boolean).join('\n')
		}
	});

	return {
		success: true,
		message: emailSent
			? `${isApplication ? 'Candidature' : 'Demande'} refusée, email envoyé`
			: `${isApplication ? 'Candidature' : 'Demande'} refusée, mais l’email n’a pas pu partir : pensez à prévenir la personne`
	};
}

// ==========================================
// « En cours de traitement » : la personne en charge a commencé (la tâche « Répondre » disparaît)
// ==========================================
const formIdSchema = z.object({ formId: z.uuid('Demande invalide') });

export async function markFormInProgress({
	request,
	locals
}: {
	request: Request;
	locals: App.Locals;
}) {
	if (!locals.user) return { success: false, error: 'Non authentifié' };

	const parsed = formIdSchema.safeParse(Object.fromEntries(await request.formData()));
	if (!parsed.success) return { success: false, error: 'Demande invalide' };
	const { formId } = parsed.data;

	const form = await prisma.form.findUnique({
		where: { id: formId },
		select: {
			status: true,
			assignedToId: true,
			catId: true,
			_count: { select: { assignees: true } }
		}
	});
	if (!form) return { success: false, error: 'Demande introuvable' };
	if (!(await canManageForm(locals.user, form))) {
		return { success: false, error: 'Vous n’êtes pas autorisée à traiter cette demande' };
	}
	// Règle : on ne commence qu'une demande qui a une référente (ou des admins qui la suivent)
	if (!form.assignedToId && form._count.assignees === 0) {
		return { success: false, error: 'Assignez d’abord cette demande à quelqu’un' };
	}

	// Seulement depuis « En attente » (deux clics en même temps : un seul passe)
	const updated = await prisma.form.updateMany({
		where: { id: formId, status: 'PENDING' },
		data: { status: 'IN_PROGRESS' }
	});
	if (updated.count === 0) return { success: false, error: 'Cette demande n’est plus en attente' };
	return { success: true, message: 'C’est noté : vous vous occupez de cette demande' };
}

// ==========================================
// Candidatures bénévole / colab : les admins qui les suivent (plusieurs possibles)
// ==========================================
const formAssigneeSchema = z.object({
	formId: z.uuid('Demande invalide'),
	volunteerId: z.uuid('Choisissez une admin')
});

/** Ajouter une admin (réservé aux admins ; seulement une admin peut être ajoutée) */
export async function addFormAssignee({
	request,
	locals
}: {
	request: Request;
	locals: App.Locals;
}) {
	if (!hasAdminRole(locals.user)) return { success: false, error: 'Action réservée à l’admin' };

	const parsed = formAssigneeSchema.safeParse(Object.fromEntries(await request.formData()));
	if (!parsed.success) return { success: false, error: 'Données invalides' };
	const { formId, volunteerId } = parsed.data;

	const [form, volunteer] = await Promise.all([
		prisma.form.findUnique({ where: { id: formId }, select: { type: true } }),
		prisma.volunteer.findUnique({ where: { id: volunteerId }, select: { role: true } })
	]);
	if (!form || !MULTI_ASSIGNEE_FORM_TYPES.includes(form.type)) {
		return { success: false, error: 'Demande introuvable' };
	}
	if (!volunteer || !isAdminLevel(volunteer.role)) {
		return { success: false, error: 'Seule une admin peut suivre cette candidature' };
	}

	await prisma.formAssignee.upsert({
		where: { formId_volunteerId: { formId, volunteerId } },
		create: { formId, volunteerId },
		update: {}
	});
	return { success: true, message: 'Admin ajoutée' };
}

/** Retirer une admin (une admin peut retirer n'importe laquelle, elle-même comprise) */
export async function removeFormAssignee({
	request,
	locals
}: {
	request: Request;
	locals: App.Locals;
}) {
	if (!hasAdminRole(locals.user)) return { success: false, error: 'Action réservée à l’admin' };

	const parsed = formAssigneeSchema.safeParse(Object.fromEntries(await request.formData()));
	if (!parsed.success) return { success: false, error: 'Données invalides' };

	await prisma.formAssignee.deleteMany({ where: parsed.data });
	return { success: true, message: 'Admin retirée' };
}
