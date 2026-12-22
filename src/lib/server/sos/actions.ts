import { fail, type RequestEvent } from '@sveltejs/kit';
import prisma from '#lib/server/prisma.ts';
import { hasAdminRole } from '#lib/server/permissions/roles.ts';
import { canManageCat } from '#lib/server/permissions/cat.ts';
import {
	canHandleSos,
	canSeeSos,
	canTakeSos,
	canValidateSos
} from '#lib/server/permissions/sos.ts';
import { formatDateNum } from '#lib/utils/date.ts';
import { randomUUID } from 'node:crypto';
import { zodFieldErrors } from '#lib/utils/zodErrors.ts';
import {
	assignSosSchema,
	createSosSchema,
	dismissSosSchema,
	linkCatSosSchema,
	sosHelperSchema,
	sosIdSchema,
	sosPairSchema,
	sosReporterIdSchema,
	sosReporterSchema,
	updateSosSchema
} from '#lib/schemas/sos.ts';

// Les actions de la page SOS (et le rattachement d'un chat, depuis sa fiche).
// Les droits sont relus en base à chaque fois : jamais ceux envoyés par le navigateur.

async function readForm(request: Request) {
	return Object.fromEntries(await request.formData());
}

const validationError = (error: Parameters<typeof zodFieldErrors>[0]) =>
	fail(400, { success: false, error: 'Erreur de validation', errors: zodFieldErrors(error) });

const sosRightsSelect = {
	id: true,
	status: true,
	handledById: true,
	groupId: true,
	helpers: { select: { volunteerId: true } }
} as const;

/** Le SOS et ce qu'il faut pour ses droits (la responsable, ses renforts) */
async function loadSos(sosId: string) {
	const sos = await prisma.sos.findUnique({ where: { id: sosId }, select: sosRightsSelect });
	if (!sos) return null;
	const { helpers, ...rest } = sos;
	return { ...rest, helperIds: helpers.map((helper) => helper.volunteerId) };
}

/** Un SOS reçu par téléphone, mail… : comme ceux du site, il attend la validation d'une admin */
export async function createSosAction({ request, locals }: RequestEvent) {
	const user = locals.user;
	if (!user) return fail(401, { success: false, error: 'Non connecté' });

	const parsed = createSosSchema.safeParse(await readForm(request));
	if (!parsed.success) return validationError(parsed.error);

	const { reportedAt, reporterFirstName, reporterLastName, reporterPhone, reporterEmail, ...data } =
		parsed.data;
	const day = new Date(reportedAt);
	const sos = await prisma.sos.create({
		data: {
			...data,
			reportedAt: day,
			status: 'PENDING',
			reporters: {
				create: {
					firstName: reporterFirstName,
					lastName: reporterLastName,
					phone: reporterPhone,
					email: reporterEmail,
					source: data.source,
					reportedAt: day
				}
			}
		},
		select: { id: true }
	});
	return {
		success: true,
		sosId: sos.id,
		message: 'SOS enregistré : il attend la validation d’une admin'
	};
}

/** Valider un SOS (admin) : il part dans le pool, « À prendre » par toutes les bénévoles */
export async function validateSosAction({ request, locals }: RequestEvent) {
	const user = locals.user;
	if (!user) return fail(401, { success: false, error: 'Non connecté' });

	const parsed = sosIdSchema.safeParse(await readForm(request));
	if (!parsed.success) return fail(400, { success: false, error: 'SOS invalide' });

	const sos = await loadSos(parsed.data.sosId);
	if (!sos) return fail(404, { success: false, error: 'SOS introuvable' });
	if (!canValidateSos(user, sos)) {
		return fail(409, { success: false, error: 'Ce SOS n’est plus à valider' });
	}
	// La condition sur le statut : si une autre admin l'a traité entre-temps, rien ne change
	const updated = await prisma.sos.updateMany({
		where: { id: sos.id, status: 'PENDING' },
		data: { status: 'NEW' }
	});
	if (updated.count === 0) {
		return fail(409, { success: false, error: 'Ce SOS vient d’être traité par une autre admin' });
	}
	return { success: true, message: 'SOS validé : les bénévoles peuvent le prendre' };
}

/**
 * « C'est le même SOS » (admin, à la validation) : le SOS à valider disparaît dans l'autre.
 * Ses personnes qui signalent rejoignent l'autre SOS, sa description s'ajoute à la sienne
 * (datée), et son lieu complète celui de l'autre s'il n'en avait pas.
 */
export async function mergeSosAction({ request, locals }: RequestEvent) {
	const user = locals.user;
	if (!user) return fail(401, { success: false, error: 'Non connecté' });

	const parsed = sosPairSchema.safeParse(await readForm(request));
	if (!parsed.success) return validationError(parsed.error);
	const { sosId, otherId } = parsed.data;
	if (sosId === otherId) return fail(400, { success: false, error: 'Choisissez un autre SOS' });

	const [source, target] = await Promise.all([
		prisma.sos.findUnique({
			where: { id: sosId },
			select: {
				status: true,
				reportedAt: true,
				description: true,
				address: true,
				city: true,
				postalCode: true,
				district: true,
				latitude: true,
				longitude: true,
				reporters: { select: { firstName: true }, orderBy: { reportedAt: 'asc' } }
			}
		}),
		prisma.sos.findUnique({
			where: { id: otherId },
			select: { id: true, description: true, address: true, latitude: true, city: true }
		})
	]);
	if (!source || !target) return fail(404, { success: false, error: 'SOS introuvable' });
	if (!canValidateSos(user, source)) {
		return fail(409, {
			success: false,
			error: 'Seul un SOS à valider peut être fondu dans un autre'
		});
	}

	const who = source.reporters.map((reporter) => reporter.firstName).join(', ');
	const addedText = source.description
		? `Signalement du ${formatDateNum(source.reportedAt)}${who ? ` (${who})` : ''} :\n${source.description}`
		: null;
	const description = [target.description, addedText].filter(Boolean).join('\n\n') || null;
	const hasPlace = !!target.address || !!target.city || target.latitude !== null;

	await prisma.$transaction([
		prisma.sosReporter.updateMany({ where: { sosId }, data: { sosId: target.id } }),
		prisma.sos.update({
			where: { id: target.id },
			data: {
				description,
				...(!hasPlace && {
					address: source.address,
					city: source.city,
					postalCode: source.postalCode,
					district: source.district,
					latitude: source.latitude,
					longitude: source.longitude
				})
			}
		}),
		prisma.sos.delete({ where: { id: sosId } })
	]);
	return { success: true, sosId: target.id, message: 'Signalement ajouté à l’autre SOS' };
}

/** « Je le prends en charge » : le SOS passe en cours, à son nom */
export async function takeSosAction({ request, locals }: RequestEvent) {
	const user = locals.user;
	if (!user) return fail(401, { success: false, error: 'Non connecté' });

	const parsed = sosIdSchema.safeParse(await readForm(request));
	if (!parsed.success) return fail(400, { success: false, error: 'SOS invalide' });

	const sos = await loadSos(parsed.data.sosId);
	if (!sos) return fail(404, { success: false, error: 'SOS introuvable' });
	if (!canTakeSos(user, sos)) {
		return fail(409, { success: false, error: 'Ce SOS est déjà pris en charge' });
	}

	// updateMany avec la condition : si une autre bénévole l'a pris entre-temps, rien ne change
	const updated = await prisma.sos.updateMany({
		where: { id: sos.id, status: 'NEW', handledById: null },
		data: { status: 'IN_PROGRESS', handledById: user.id, handledAt: new Date() }
	});
	if (updated.count === 0) {
		return fail(409, { success: false, error: 'Ce SOS vient d’être pris par une autre bénévole' });
	}
	return { success: true, message: 'Vous traitez ce SOS' };
}

/** Compléter : catégorie, lieu (adresse + GPS), situation */
export async function updateSosAction({ request, locals }: RequestEvent) {
	const user = locals.user;
	if (!user) return fail(401, { success: false, error: 'Non connecté' });

	const parsed = updateSosSchema.safeParse(await readForm(request));
	if (!parsed.success) return validationError(parsed.error);

	const { sosId, reportedAt, ...data } = parsed.data;
	const sos = await loadSos(sosId);
	if (!sos) return fail(404, { success: false, error: 'SOS introuvable' });
	if (!canHandleSos(user, sos)) {
		return fail(403, {
			success: false,
			error: 'Seule la bénévole qui traite ce SOS peut le modifier'
		});
	}

	await prisma.sos.update({
		where: { id: sosId },
		data: { ...data, reportedAt: new Date(reportedAt) }
	});
	return { success: true, message: 'SOS mis à jour' };
}

/** Confier le SOS à une autre bénévole (admin) */
export async function assignSosAction({ request, locals }: RequestEvent) {
	if (!hasAdminRole(locals.user)) {
		return fail(403, { success: false, error: 'Action réservée à l’admin' });
	}

	const parsed = assignSosSchema.safeParse(await readForm(request));
	if (!parsed.success) return validationError(parsed.error);

	const { sosId, volunteerId } = parsed.data;
	const sos = await loadSos(sosId);
	if (!sos) return fail(404, { success: false, error: 'SOS introuvable' });

	await prisma.sos.update({
		where: { id: sosId },
		data: {
			handledById: volunteerId,
			handledAt: new Date(),
			// Un SOS à prendre (ou encore à valider) confié à quelqu'un devient « en cours »
			...((sos.status === 'NEW' || sos.status === 'PENDING') && { status: 'IN_PROGRESS' })
		}
	});
	return { success: true, message: 'SOS confié' };
}

/** Classer sans suite (chat décédé, introuvable…) */
export async function dismissSosAction({ request, locals }: RequestEvent) {
	const user = locals.user;
	if (!user) return fail(401, { success: false, error: 'Non connecté' });

	const parsed = dismissSosSchema.safeParse(await readForm(request));
	if (!parsed.success) return validationError(parsed.error);

	const { sosId, dismissReason, dismissNote } = parsed.data;
	const sos = await loadSos(sosId);
	if (!sos) return fail(404, { success: false, error: 'SOS introuvable' });
	if (!canHandleSos(user, sos)) {
		return fail(403, {
			success: false,
			error: 'Seule la bénévole qui traite ce SOS peut le classer'
		});
	}
	if (sos.status === 'CLOSED' || (await prisma.cat.count({ where: { sosId } })) > 0) {
		return fail(409, {
			success: false,
			error: 'Ce SOS a déjà des chats : il ne peut plus être classé sans suite'
		});
	}

	// Déjà sans suite : on change seulement le motif et la note (la date reste celle du classement)
	const already = sos.status === 'DISMISSED';
	await prisma.sos.update({
		where: { id: sosId },
		data: {
			status: 'DISMISSED',
			dismissReason,
			dismissNote,
			...(!already && { closedAt: new Date() })
		}
	});
	return {
		success: true,
		message: already
			? 'Motif mis à jour'
			: sos.status === 'PENDING'
				? 'SOS refusé : classé sans suite'
				: 'SOS classé sans suite'
	};
}

/**
 * Clôturer un SOS : tous ses chats sont pris en charge par l'asso. C'est la bénévole qui le
 * décide (le nombre de chats varie), avec au moins un chat ; sans chat, c'est « Classer sans suite ».
 */
export async function closeSosAction({ request, locals }: RequestEvent) {
	const user = locals.user;
	if (!user) return fail(401, { success: false, error: 'Non connecté' });

	const parsed = sosIdSchema.safeParse(await readForm(request));
	if (!parsed.success) return fail(400, { success: false, error: 'SOS invalide' });

	const sos = await loadSos(parsed.data.sosId);
	if (!sos || sos.status !== 'IN_PROGRESS') {
		return fail(404, { success: false, error: 'SOS introuvable' });
	}
	if (!canHandleSos(user, sos)) {
		return fail(403, {
			success: false,
			error: 'Seule la bénévole qui traite ce SOS peut le clôturer'
		});
	}
	if ((await prisma.cat.count({ where: { sosId: sos.id } })) === 0) {
		return fail(409, {
			success: false,
			error: 'Ce SOS n’a pas encore de chat : créez-le, ou classez le SOS sans suite'
		});
	}

	await prisma.sos.update({
		where: { id: sos.id },
		data: { status: 'CLOSED', closedAt: new Date() }
	});
	return { success: true, message: 'SOS clôturé' };
}

/** Rouvrir un SOS classé sans suite ou clôturé par erreur : il repasse en cours */
export async function reopenSosAction({ request, locals }: RequestEvent) {
	const user = locals.user;
	if (!user) return fail(401, { success: false, error: 'Non connecté' });

	const parsed = sosIdSchema.safeParse(await readForm(request));
	if (!parsed.success) return fail(400, { success: false, error: 'SOS invalide' });

	const sos = await loadSos(parsed.data.sosId);
	if (!sos || (sos.status !== 'DISMISSED' && sos.status !== 'CLOSED')) {
		return fail(404, { success: false, error: 'SOS introuvable' });
	}
	if (!canHandleSos(user, sos)) {
		return fail(403, {
			success: false,
			error: 'Seule la bénévole qui traite ce SOS peut le rouvrir'
		});
	}

	// Personne ne le traitait (refusé à la validation, ou classé depuis le pool) : il repasse
	// par la validation
	await prisma.sos.update({
		where: { id: sos.id },
		data: {
			status: sos.handledById ? 'IN_PROGRESS' : 'PENDING',
			dismissReason: null,
			dismissNote: null,
			closedAt: null
		}
	});
	return { success: true, message: 'SOS rouvert' };
}

/**
 * Rattacher un chat qui existe déjà à un SOS, depuis la fiche du chat (ou l'en détacher).
 * Il faut pouvoir gérer le chat ET traiter le SOS. Le SOS reste en cours : sa bénévole le clôture.
 */
export async function linkCatSosAction({ request, locals }: RequestEvent) {
	const user = locals.user;
	if (!user) return fail(401, { success: false, error: 'Non connecté' });

	const parsed = linkCatSosSchema.safeParse(await readForm(request));
	if (!parsed.success) return validationError(parsed.error);

	const { catId, sosId } = parsed.data;
	if (!(await canManageCat(user, catId))) {
		return fail(403, { success: false, error: 'Vous n’avez pas le droit de modifier ce chat' });
	}

	if (!sosId) {
		await prisma.cat.update({ where: { id: catId }, data: { sosId: null } });
		return { success: true, message: 'Chat détaché du SOS' };
	}

	const sos = await loadSos(sosId);
	if (!sos || sos.status === 'DISMISSED') {
		return fail(404, { success: false, error: 'SOS introuvable' });
	}
	if (!canHandleSos(user, sos)) {
		return fail(403, {
			success: false,
			error: 'Seule la bénévole qui traite ce SOS peut y rattacher un chat'
		});
	}

	await prisma.cat.update({ where: { id: catId }, data: { sosId } });
	return { success: true, message: 'Chat rattaché au SOS' };
}

/**
 * Pour createCat : vérifie qu'un chat peut être créé depuis ce SOS.
 * Renvoie le SOS (avec la bénévole qui le traite) ou un message d'erreur.
 */
export async function sosForNewCat(sosId: string, user: NonNullable<App.Locals['user']>) {
	const sos = await loadSos(sosId);
	if (!sos || sos.status === 'DISMISSED') return { ok: false as const, error: 'SOS introuvable' };
	if (!canHandleSos(user, sos)) {
		return {
			ok: false as const,
			error: 'Seules les bénévoles qui traitent ce SOS peuvent créer ses chats'
		};
	}
	return { ok: true as const, sos };
}

/** Ajouter une bénévole en renfort sur un SOS (admin) */
export async function addSosHelperAction({ request, locals }: RequestEvent) {
	if (!hasAdminRole(locals.user)) {
		return fail(403, { success: false, error: 'Action réservée à l’admin' });
	}
	const parsed = sosHelperSchema.safeParse(await readForm(request));
	if (!parsed.success) return validationError(parsed.error);
	const { sosId, volunteerId } = parsed.data;

	const sos = await loadSos(sosId);
	if (!sos) return fail(404, { success: false, error: 'SOS introuvable' });
	if (sos.handledById === volunteerId) {
		return fail(400, { success: false, error: 'Elle traite déjà ce SOS' });
	}
	const volunteer = await prisma.volunteer.count({ where: { id: volunteerId } });
	if (volunteer === 0) return fail(404, { success: false, error: 'Bénévole introuvable' });

	// Déjà en renfort : rien à faire
	await prisma.sosHelper.upsert({
		where: { sosId_volunteerId: { sosId, volunteerId } },
		create: { sosId, volunteerId },
		update: {}
	});
	return { success: true, message: 'Bénévole ajoutée en renfort' };
}

/** Retirer une bénévole en renfort (admin) */
export async function removeSosHelperAction({ request, locals }: RequestEvent) {
	if (!hasAdminRole(locals.user)) {
		return fail(403, { success: false, error: 'Action réservée à l’admin' });
	}
	const parsed = sosHelperSchema.safeParse(await readForm(request));
	if (!parsed.success) return validationError(parsed.error);
	const { sosId, volunteerId } = parsed.data;

	await prisma.sosHelper.deleteMany({ where: { sosId, volunteerId } });
	return { success: true, message: 'Bénévole retirée du SOS' };
}

// ===== LES PERSONNES QUI SIGNALENT =====

/** Ajouter une personne qui signale, ou la modifier (celle qui traite le SOS, ou l'admin) */
export async function saveSosReporterAction({ request, locals }: RequestEvent) {
	const user = locals.user;
	if (!user) return fail(401, { success: false, error: 'Non connecté' });

	const parsed = sosReporterSchema.safeParse(await readForm(request));
	if (!parsed.success) return validationError(parsed.error);
	const { sosId, reporterId, source, reportedAt, ...person } = parsed.data;

	const sos = await loadSos(sosId);
	if (!sos) return fail(404, { success: false, error: 'SOS introuvable' });
	if (!canHandleSos(user, sos)) {
		return fail(403, {
			success: false,
			error: 'Seule la bénévole qui traite ce SOS peut modifier les personnes qui signalent'
		});
	}

	const data = {
		firstName: person.reporterFirstName,
		lastName: person.reporterLastName,
		phone: person.reporterPhone,
		email: person.reporterEmail,
		source,
		reportedAt: new Date(reportedAt)
	};
	if (reporterId) {
		const updated = await prisma.sosReporter.updateMany({ where: { id: reporterId, sosId }, data });
		if (updated.count === 0) return fail(404, { success: false, error: 'Personne introuvable' });
		return { success: true, message: 'Personne mise à jour' };
	}
	await prisma.sosReporter.create({ data: { ...data, sosId } });
	return { success: true, message: 'Personne ajoutée au SOS' };
}

/** Retirer une personne qui signale (il en reste toujours au moins une) */
export async function removeSosReporterAction({ request, locals }: RequestEvent) {
	const user = locals.user;
	if (!user) return fail(401, { success: false, error: 'Non connecté' });

	const parsed = sosReporterIdSchema.safeParse(await readForm(request));
	if (!parsed.success) return fail(400, { success: false, error: 'Personne invalide' });
	const { sosId, reporterId } = parsed.data;

	const sos = await loadSos(sosId);
	if (!sos) return fail(404, { success: false, error: 'SOS introuvable' });
	if (!canHandleSos(user, sos)) {
		return fail(403, {
			success: false,
			error: 'Seule la bénévole qui traite ce SOS peut la retirer'
		});
	}
	const count = await prisma.sosReporter.count({ where: { sosId } });
	if (count <= 1) {
		return fail(409, { success: false, error: 'Un SOS garde au moins une personne qui signale' });
	}
	await prisma.sosReporter.deleteMany({ where: { id: reporterId, sosId } });
	return { success: true, message: 'Personne retirée du SOS' };
}

// ===== LES SOS LIÉS =====

/**
 * Lier deux SOS (le même endroit) : ils partagent un groupId. Si l'un est déjà lié à
 * d'autres, tout le monde se retrouve dans le même groupe. Chacun garde son statut.
 */
export async function linkSosAction({ request, locals }: RequestEvent) {
	const user = locals.user;
	if (!user) return fail(401, { success: false, error: 'Non connecté' });

	const parsed = sosPairSchema.safeParse(await readForm(request));
	if (!parsed.success) return validationError(parsed.error);
	const { sosId, otherId } = parsed.data;
	if (sosId === otherId) return fail(400, { success: false, error: 'Choisissez un autre SOS' });

	const [sos, other] = await Promise.all([loadSos(sosId), loadSos(otherId)]);
	if (!sos || !other || !canSeeSos(user, other)) {
		return fail(404, { success: false, error: 'SOS introuvable' });
	}
	if (!canHandleSos(user, sos)) {
		return fail(403, { success: false, error: 'Seule la bénévole qui traite ce SOS peut le lier' });
	}
	if (sos.groupId && sos.groupId === other.groupId) {
		return { success: true, message: 'Ces SOS sont déjà liés' };
	}

	const groupId = sos.groupId ?? other.groupId ?? randomUUID();
	// Les deux groupes (s'il y en a) n'en font plus qu'un
	const groups = [sos.groupId, other.groupId].filter((id): id is string => !!id);
	await prisma.sos.updateMany({
		where: { OR: [{ id: { in: [sosId, otherId] } }, { groupId: { in: groups } }] },
		data: { groupId }
	});
	return { success: true, message: 'SOS liés' };
}

/** Délier un SOS de son groupe (les autres restent liés entre eux) */
export async function unlinkSosAction({ request, locals }: RequestEvent) {
	const user = locals.user;
	if (!user) return fail(401, { success: false, error: 'Non connecté' });

	const parsed = sosPairSchema.safeParse(await readForm(request));
	if (!parsed.success) return validationError(parsed.error);
	const { sosId, otherId } = parsed.data;

	// Délier « cet autre SOS » depuis la fiche de sosId : il faut pouvoir traiter l'un des deux
	const [sos, other] = await Promise.all([loadSos(sosId), loadSos(otherId)]);
	if (!sos || !other || !sos.groupId || sos.groupId !== other.groupId) {
		return fail(404, { success: false, error: 'Ces SOS ne sont pas liés' });
	}
	if (!canHandleSos(user, sos) && !canHandleSos(user, other)) {
		return fail(403, {
			success: false,
			error: 'Seule la bénévole qui traite ce SOS peut le délier'
		});
	}

	await prisma.$transaction(async (tx) => {
		await tx.sos.update({ where: { id: otherId }, data: { groupId: null } });
		// Resté seul dans son groupe : plus de lien du tout
		const left = await tx.sos.findMany({ where: { groupId: sos.groupId }, select: { id: true } });
		if (left.length <= 1) {
			await tx.sos.updateMany({ where: { groupId: sos.groupId }, data: { groupId: null } });
		}
	});
	return { success: true, message: 'SOS déliés' };
}
