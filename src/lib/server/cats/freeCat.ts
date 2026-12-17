import { fail, type RequestEvent } from '@sveltejs/kit';
import type { Prisma } from '@prisma/client';
import prisma from '#lib/server/prisma.ts';
import { hasAdminRole } from '#lib/server/permissions/roles.ts';
import { canCreateCat, canManageCat } from '#lib/server/permissions/cat.ts';
import { zodFieldErrors } from '#lib/utils/zodErrors.ts';
import { catNumberRegex } from '#lib/schemas/cat.ts';
import { z } from 'zod';
import { sosForNewCat } from '#lib/server/sos/actions.ts';
import { FREE_CAT_STERILIZATION_REASON } from '#lib/constants/freeCat.ts';
import {
	convertFreeCatSchema,
	createFreeCatSchema,
	updateFreeCatSchema,
	type UpdateFreeCatInput
} from '#lib/schemas/freeCat.ts';

// Les chats libres : attrapés par une bénévole, stérilisés, puis relâchés.
// Un chat libre = un Cat au statut FREE + ses infos (FreeCatInfo). La stérilisation est un soin,
// la bénévole qui l'a attrapé est sa gestionnaire (CatVolunteer) : comme pour un chat asso.
// Les droits sont relus en base à chaque fois : jamais ceux envoyés par le navigateur.

async function readForm(request: Request) {
	return Object.fromEntries(await request.formData());
}

const validationError = (error: Parameters<typeof zodFieldErrors>[0]) =>
	fail(400, { success: false, error: 'Erreur de validation', errors: zodFieldErrors(error) });

const fieldError = (field: string, message: string) =>
	fail(400, { success: false, error: message, errors: { [field]: [message] } });

/** La puce OU le tatouage, selon ce qui a été choisi (l'autre est vidé) */
function identificationOf(
	data: Pick<UpdateFreeCatInput, 'identificationKind' | 'identificationNumber'>
) {
	const number = data.identificationKind ? (data.identificationNumber ?? null) : null;
	return {
		chipId: data.identificationKind === 'CHIP' ? number : null,
		tattooId: data.identificationKind === 'TATTOO' ? number : null,
		isIdentify: number !== null
	};
}

/**
 * Les numéros (C d'un chat asso, L d'un chat libre), la puce et le tatouage sont uniques : le
 * message dit lequel est pris. Un numéro L peut aussi être celui d'un ancien chat libre
 */
async function findTakenIdentifier(
	ids: {
		catNumber?: string | null;
		freeNumber?: string | null;
		chipId: string | null;
		tattooId: string | null;
	},
	excludeCatId?: string
) {
	const checks = [
		{
			where: { catNumber: ids.catNumber },
			field: 'catNumber',
			message: 'Ce N° Pattounes est déjà utilisé'
		},
		{
			where: { catNumber: ids.freeNumber },
			field: 'freeNumber',
			message: 'Ce numéro de chat libre est déjà utilisé'
		},
		{
			// Relation 1-1 facultative : le filtre passe par « is »
			where: { freeInfo: { is: { freeNumber: ids.freeNumber } } },
			value: ids.freeNumber,
			field: 'freeNumber',
			message: 'Ce numéro de chat libre est déjà utilisé'
		},
		{
			where: { chipId: ids.chipId },
			field: 'identificationNumber',
			message: 'Ce numéro de puce est déjà utilisé'
		},
		{
			where: { tattooId: ids.tattooId },
			field: 'identificationNumber',
			message: 'Ce tatouage est déjà utilisé'
		}
	];
	for (const check of checks) {
		// Rien à chercher : champ vide
		const value = 'value' in check ? check.value : Object.values(check.where)[0];
		if (!value) continue;
		const existing = await prisma.cat.findFirst({
			where: { ...check.where, ...(excludeCatId ? { id: { not: excludeCatId } } : {}) },
			select: { id: true }
		});
		if (existing) return check;
	}
	return null;
}

/** Le lieu de relâchage, le payeur, le nourrisseur : ce que contient FreeCatInfo */
function freeInfoData(data: Omit<UpdateFreeCatInput, 'catId'>) {
	return {
		payer: data.payer,
		payerOther: data.payer === 'OTHER' ? (data.payerOther ?? null) : null,
		address: data.address ?? null,
		city: data.city ?? null,
		postalCode: data.postalCode ?? null,
		district: data.district ?? null,
		latitude: data.latitude ?? null,
		longitude: data.longitude ?? null,
		feederName: data.feederName,
		feederContact: data.feederContact,
		notes: data.notes ?? null
	} satisfies Omit<Prisma.FreeCatInfoUncheckedCreateInput, 'catId'>;
}

/** Créer un chat libre, sa stérilisation (un soin) et le lien avec sa gestionnaire : tout ou rien */
export async function createFreeCatAction({ request, locals }: RequestEvent) {
	const user = locals.user;
	if (!canCreateCat(user)) {
		return fail(403, { success: false, error: 'Non autorisé' });
	}

	const form = await readForm(request);
	const parsed = createFreeCatSchema.safeParse(form);
	if (!parsed.success) return validationError(parsed.error);
	const data = parsed.data;

	// Créé depuis un SOS : il faut pouvoir traiter ce SOS. Ses bénévoles suivront aussi le chat
	const rawSosId = typeof form.sosId === 'string' && form.sosId ? form.sosId : null;
	let sosId: string | null = null;
	let sosVolunteerIds: string[] = [];
	if (rawSosId) {
		if (!z.uuid().safeParse(rawSosId).success) {
			return fail(400, { success: false, error: 'SOS invalide' });
		}
		const check = await sosForNewCat(rawSosId, user);
		if (!check.ok) return fail(403, { success: false, error: check.error });
		sosId = rawSosId;
		sosVolunteerIds = [
			...(check.sos.handledById ? [check.sos.handledById] : []),
			...check.sos.helperIds
		];
	}

	// Une bénévole crée ses chats libres ; l'admin choisit la bénévole qui l'a attrapé
	const volunteerId = hasAdminRole(user) ? data.volunteerId : user.id;
	if (!volunteerId) {
		return fieldError('volunteerId', 'Choisissez la bénévole qui a attrapé le chat');
	}
	const volunteer = await prisma.volunteer.findUnique({
		where: { id: volunteerId },
		select: { id: true }
	});
	if (!volunteer) return fieldError('volunteerId', 'Bénévole introuvable');

	if (data.veterinarianId) {
		const vet = await prisma.veterinarian.count({ where: { id: data.veterinarianId } });
		if (vet === 0) return fieldError('veterinarianId', 'Vétérinaire introuvable');
	}

	const identification = identificationOf(data);
	const taken = await findTakenIdentifier({ freeNumber: data.freeNumber, ...identification });
	if (taken) return fieldError(taken.field, taken.message);

	try {
		// La gestionnaire, et les bénévoles du SOS (s'il y en a un)
		const managers = [...new Set([volunteerId, ...sosVolunteerIds])];
		const cat = await prisma.$transaction(async (tx) => {
			if (sosId) {
				await tx.sos.update({
					where: { id: sosId },
					data: { status: 'CLOSED', closedAt: new Date() }
				});
			}
			return tx.cat.create({
				data: {
					status: 'FREE',
					...(sosId && { sos: { connect: { id: sosId } } }),
					// Jamais affiché sur le site public
					isVisible: false,
					sex: data.sex,
					// Son numéro de chat libre (L…) : son numéro de suivi tant qu'il est libre
					catNumber: data.freeNumber,
					...identification,
					isSterilize: true,
					freeInfo: { create: freeInfoData(data) },
					cares: {
						create: {
							type: 'STERILIZE',
							date: new Date(data.sterilizedAt),
							reason: FREE_CAT_STERILIZATION_REASON,
							veterinarianId: data.veterinarianId ?? null,
							veterinary: data.veterinarianId ? null : (data.veterinary ?? null)
						}
					},
					volunteers: { create: managers.map((id) => ({ volunteerId: id })) }
				},
				// Le soin de stérilisation : la page y joint ensuite son PDF (addCareDocuments)
				select: { id: true, cares: { select: { id: true } } }
			});
		});
		return {
			success: true,
			message: 'Chat libre enregistré',
			catId: cat.id,
			careId: cat.cares[0]?.id ?? null
		};
	} catch (error) {
		console.error('Erreur création chat libre:', error);
		return fail(500, { success: false, error: 'Erreur lors de la création' });
	}
}

/** Modifier un chat libre (ou les infos d'origine d'un ancien chat libre) */
export async function updateFreeCatAction({ request, locals }: RequestEvent) {
	const user = locals.user;
	if (!user) return fail(401, { success: false, error: 'Non connecté' });

	const parsed = updateFreeCatSchema.safeParse(await readForm(request));
	if (!parsed.success) return validationError(parsed.error);
	const { catId, ...data } = parsed.data;

	if (!(await canManageCat(user, catId))) {
		return fail(403, { success: false, error: 'Vous n’avez pas le droit de modifier ce chat' });
	}
	const cat = await prisma.cat.findUnique({
		where: { id: catId },
		select: { status: true, freeInfo: { select: { catId: true } } }
	});
	if (!cat?.freeInfo)
		return fail(404, { success: false, error: 'Ce chat n’est pas un chat libre' });

	const identification = identificationOf(data);
	const taken = await findTakenIdentifier(
		{ freeNumber: data.freeNumber, ...identification },
		catId
	);
	if (taken) return fieldError(taken.field, taken.message);

	// Encore libre : le numéro L est son numéro de suivi. Passé en asso : c'est son ancien
	// numéro, gardé dans ses infos de chat libre (son numéro C ne change pas ici)
	const isFree = cat.status === 'FREE';
	await prisma.cat.update({
		where: { id: catId },
		data: {
			sex: data.sex,
			...(isFree && { catNumber: data.freeNumber }),
			...identification,
			freeInfo: {
				update: { ...freeInfoData(data), ...(!isFree && { freeNumber: data.freeNumber }) }
			}
		}
	});
	return { success: true, message: 'Chat libre modifié' };
}

/** Passer un chat libre en chat asso : il entre dans le parcours normal (FA, adoption…) */
export async function convertFreeCatAction({ request, locals }: RequestEvent) {
	const user = locals.user;
	if (!user) return fail(401, { success: false, error: 'Non connecté' });

	const parsed = convertFreeCatSchema.safeParse(await readForm(request));
	if (!parsed.success) return validationError(parsed.error);
	const { catId, status, catNumber } = parsed.data;

	if (!(await canManageCat(user, catId))) {
		return fail(403, { success: false, error: 'Vous n’avez pas le droit de modifier ce chat' });
	}
	const cat = await prisma.cat.findUnique({
		where: { id: catId },
		select: { status: true, catNumber: true }
	});
	if (!cat || cat.status !== 'FREE') {
		return fail(409, { success: false, error: 'Ce chat n’est plus un chat libre' });
	}

	// Un chat asso a un numéro C. Son numéro L (chat libre) est gardé dans ses infos de chat
	// libre. Un ancien chat libre qui avait déjà un numéro C (avant les numéros L) le garde
	const hasAssoNumber = !!cat.catNumber && catNumberRegex.test(cat.catNumber);
	const number = hasAssoNumber ? cat.catNumber : (catNumber ?? null);
	if (!number) return fieldError('catNumber', 'Le N° Pattounes est obligatoire pour un chat asso');
	if (!hasAssoNumber) {
		const taken = await findTakenIdentifier({ catNumber: number, chipId: null, tattooId: null });
		if (taken) return fieldError(taken.field, taken.message);
	}
	const freeNumber = hasAssoNumber ? null : cat.catNumber;

	// Seulement s'il est encore libre (deux clics en même temps : un seul passe)
	const [updated] = await prisma.$transaction([
		prisma.cat.updateMany({
			where: { id: catId, status: 'FREE' },
			data: { status, catNumber: number }
		}),
		prisma.freeCatInfo.updateMany({
			where: { catId, convertedAt: null },
			data: { convertedAt: new Date(), ...(freeNumber && { freeNumber }) }
		})
	]);
	if (updated.count === 0) {
		return fail(409, { success: false, error: 'Ce chat n’est plus un chat libre' });
	}
	return { success: true, message: 'Le chat fait maintenant partie des chats asso' };
}
