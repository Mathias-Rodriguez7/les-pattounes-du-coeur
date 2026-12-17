// src/lib/server/cares/mutations.ts
import { z } from 'zod';
import type { CareType, Prisma, Vaccinate } from '@prisma/client';
import prisma from '#lib/server/prisma.ts';
import { createCareSchema } from '#lib/schemas/care.ts';
import { canManageCat } from '#lib/server/permissions/cat.ts';
import {
	prepareMedia,
	deleteMedia,
	discardUploads,
	type MediaData
} from '#lib/server/media/mutations.ts';
import { copyFile, deleteFiles } from '#lib/server/storage.ts';
import { zodFieldErrors } from '#lib/utils/zodErrors.ts';

const MAX_DOCUMENTS = 5;

type Result = {
	success: boolean;
	message?: string;
	error?: string;
	errors?: Record<string, string[] | undefined>;
};

/** Ce que les soins d'une visite changent sur la fiche du chat (tous ensemble) */
function healthUpdateForAll(types: CareType[], currentVaccinate: Vaccinate | null) {
	return Object.assign(
		{},
		...types.map((type) => healthUpdateFor(type, currentVaccinate))
	) as Prisma.CatUpdateInput;
}

/** Ce qu'un soin change sur la fiche du chat */
function healthUpdateFor(
	type: CareType,
	currentVaccinate: Vaccinate | null
): Prisma.CatUpdateInput {
	switch (type) {
		case 'STERILIZE':
			return { isSterilize: true };
		case 'DEWORMING':
			return { isDeworming: true };
		case 'FIV_TEST':
			return { isFivTest: true };
		case 'IDENTIFICATION':
			return { isIdentify: true };
		case 'VACCINE':
			// Une injection ne suffit pas toujours : « Partiel », sauf si le chat est déjà à jour
			return currentVaccinate === 'YES' ? {} : { vaccinate: 'PARTIAL' };
		default:
			return {};
	}
}

// ==========================================
// CREATE - Ajouter un soin (et ses documents véto)
// ==========================================
export async function createCare({
	request,
	locals
}: {
	request: Request;
	locals: App.Locals;
}): Promise<Result> {
	// 1. Connecté ?
	if (!locals.user) return { success: false, error: 'Non autorisé' };

	const formData = await request.formData();

	// 2. Validation des champs simples
	//    (Object.fromEntries ne garde qu'une valeur par nom : parfait ici, pas pour les fichiers)
	// Les soins de la visite : plusieurs valeurs sous le même nom « types » → getAll
	const parsed = createCareSchema.safeParse({
		...Object.fromEntries(formData),
		types: formData.getAll('types').map(String)
	});
	if (!parsed.success) {
		return {
			success: false,
			error: 'Erreur de validation',
			errors: zodFieldErrors(parsed.error)
		};
	}

	const {
		catId,
		types,
		date,
		nextDueDate,
		reason,
		veterinary,
		veterinarianId,
		description,
		sicknessId
	} = parsed.data;

	// 3. Droits : admin, ou bénévole associée au chat
	if (!(await canManageCat(locals.user, catId))) {
		return { success: false, error: 'Vous n’avez pas le droit d’ajouter un soin à ce chat' };
	}

	// 4. Le chat (son état de vaccination sert à healthUpdateFor)
	const cat = await prisma.cat.findUnique({
		where: { id: catId },
		select: { vaccinate: true }
	});
	if (!cat) return { success: false, error: 'Chat introuvable' };

	// 5. La maladie, si elle est indiquée, doit concerner CE chat
	if (sicknessId) {
		const belongsToCat = await prisma.sickness.count({ where: { id: sicknessId, catId } });
		if (!belongsToCat) {
			return {
				success: false,
				error: 'Maladie invalide pour ce chat',
				errors: { sicknessId: ['Maladie invalide'] }
			};
		}
	}

	// 5 bis. Le vétérinaire, s'il est choisi dans la liste, doit y être encore proposé
	if (veterinarianId) {
		const isListed = await prisma.veterinarian.count({
			where: { id: veterinarianId, isActive: true }
		});
		if (!isListed) {
			return {
				success: false,
				error: 'Ce vétérinaire n’est plus dans la liste',
				errors: { veterinarianId: ['Vétérinaire invalide'] }
			};
		}
	}

	// 6. Les documents : plusieurs valeurs pour le même nom de champ → getAll
	const keys = formData.getAll('mediaStorageKey').map(String);
	const names = formData.getAll('mediaOriginalName').map(String);

	if (keys.length > MAX_DOCUMENTS) {
		await discardUploads('careDocument', keys, catId);
		return { success: false, error: `${MAX_DOCUMENTS} documents maximum par soin` };
	}

	// Toutes les vérifications S3 en parallèle
	const prepared = await Promise.all(
		keys.map((storageKey, i) =>
			prepareMedia('careDocument', { storageKey, originalName: names[i] }, catId)
		)
	);

	const failed = prepared.find((p) => !p.ok);
	if (failed && !failed.ok) {
		// Un fichier refusé : on supprime aussi les autres, sinon ils resteraient orphelins
		await discardUploads('careDocument', keys, catId);
		return { success: false, error: failed.error, errors: { media: [failed.error] } };
	}

	const medias = prepared.flatMap((p) => (p.ok ? [p.data] : []));

	// 6 bis. Plusieurs soins dans la visite : chacun a son exemplaire des documents (une copie
	// du fichier). On peut ainsi supprimer un soin sans retirer le document des autres
	const mediasPerCare: MediaData[][] = [medias];
	const copies: MediaData[] = [];
	try {
		for (let i = 1; i < types.length; i++) {
			const copied = await Promise.all(
				medias.map(async (media) => ({
					...media,
					storageKey: await copyFile(media.storageKey, media.isPrivate)
				}))
			);
			copies.push(...copied);
			mediasPerCare.push(copied);
		}
	} catch (error) {
		console.error('Erreur copie des documents du soin:', error);
		await discardUploads('careDocument', keys, catId);
		await deleteFiles(copies);
		return { success: false, error: 'Les documents n’ont pas pu être enregistrés' };
	}

	// 7. Les soins, leurs documents ET la mise à jour de la fiche : tout ou rien
	try {
		await prisma.$transaction(async (tx) => {
			for (const [index, type] of types.entries()) {
				await tx.care.create({
					data: {
						cat: { connect: { id: catId } },
						type,
						// "2026-11-06" est lu comme minuit UTC : la bonne date en base
						date: new Date(date),
						// Le rappel n'a de sens que pour un vaccin
						nextDueDate: type === 'VACCINE' && nextDueDate ? new Date(nextDueDate) : null,
						reason,
						// Un vétérinaire de la liste, OU un nom saisi (« Autre… ») : jamais les deux
						...(veterinarianId
							? { veterinarian: { connect: { id: veterinarianId } } }
							: { veterinary: veterinary ?? null }),
						description: description ?? null,
						...(sicknessId && { sickness: { connect: { id: sicknessId } } }),
						documents: {
							create: mediasPerCare[index].map((media) => ({ media: { create: media } }))
						}
					}
				});
			}

			const healthUpdate = healthUpdateForAll(types, cat.vaccinate);
			if (Object.keys(healthUpdate).length > 0) {
				await tx.cat.update({ where: { id: catId }, data: healthUpdate });
			}
		});
	} catch (error) {
		console.error('Erreur création soin:', error);
		await discardUploads('careDocument', keys, catId);
		await deleteFiles(copies);
		return { success: false, error: 'Erreur lors de l’enregistrement du soin' };
	}

	return {
		success: true,
		message: types.length > 1 ? `${types.length} soins ajoutés` : 'Soin ajouté'
	};
}

// ==========================================
// DELETE - Supprimer un soin (et ses documents)
// Ne modifie PAS la fiche du chat : à corriger à la main si besoin
// ==========================================
export async function deleteCare({
	request,
	locals
}: {
	request: Request;
	locals: App.Locals;
}): Promise<Result> {
	// 1. Connecté ?
	if (!locals.user) return { success: false, error: 'Non autorisé' };

	// 2. L'id du soin
	const formData = await request.formData();
	const careId = z.string().uuid().safeParse(formData.get('careId'));
	if (!careId.success) return { success: false, error: 'Soin invalide' };

	// 3. Le soin, avec les media de ses documents (pour nettoyer S3 ensuite)
	const care = await prisma.care.findUnique({
		where: { id: careId.data },
		include: { documents: { include: { media: true } } }
	});
	if (!care) return { success: false, error: 'Soin introuvable' };

	// 4. Droits sur le chat du soin, lu EN BASE
	if (!(await canManageCat(locals.user, care.catId))) {
		return { success: false, error: 'Vous n’avez pas le droit de supprimer ce soin' };
	}

	// 5. Le soin (ses CareDocument suivent en cascade)
	await prisma.care.delete({ where: { id: care.id } });

	// 6. Les lignes Media et leurs fichiers
	await deleteMedia(care.documents.map((document) => document.media));

	return { success: true, message: 'Soin supprimé' };
}

// ==========================================
// ADD DOCUMENTS - Joindre des PDF à un soin existant
// (le PDF de la stérilisation, envoyé juste après la création d'un chat libre : avant, le chat
// n'existait pas encore, et ses documents sont rangés dans son dossier)
// ==========================================
const addDocumentsSchema = z.object({ careId: z.uuid('Soin invalide') });

export async function addCareDocumentsAction({
	request,
	locals
}: {
	request: Request;
	locals: App.Locals;
}) {
	const user = locals.user;
	if (!user) return { success: false, error: 'Non connecté' } satisfies Result;

	const formData = await request.formData();
	const parsed = addDocumentsSchema.safeParse({ careId: formData.get('careId') });
	if (!parsed.success) return { success: false, error: 'Soin invalide' } satisfies Result;

	const care = await prisma.care.findUnique({
		where: { id: parsed.data.careId },
		select: { id: true, catId: true, _count: { select: { documents: true } } }
	});
	if (!care) return { success: false, error: 'Soin introuvable' } satisfies Result;

	const keys = formData.getAll('mediaStorageKey').map(String);
	const names = formData.getAll('mediaOriginalName').map(String);

	if (!(await canManageCat(user, care.catId))) {
		await discardUploads('careDocument', keys, care.catId);
		return { success: false, error: 'Vous ne pouvez pas modifier ce chat' } satisfies Result;
	}
	if (keys.length === 0) return { success: true, message: 'Aucun document' } satisfies Result;
	if (care._count.documents + keys.length > MAX_DOCUMENTS) {
		await discardUploads('careDocument', keys, care.catId);
		return {
			success: false,
			error: `${MAX_DOCUMENTS} documents maximum par soin`
		} satisfies Result;
	}

	const prepared = await Promise.all(
		keys.map((storageKey, i) =>
			prepareMedia('careDocument', { storageKey, originalName: names[i] }, care.catId)
		)
	);
	const failed = prepared.find((p) => !p.ok);
	if (failed && !failed.ok) {
		await discardUploads('careDocument', keys, care.catId);
		return { success: false, error: failed.error } satisfies Result;
	}

	try {
		await prisma.care.update({
			where: { id: care.id },
			data: {
				documents: {
					create: prepared.flatMap((p) => (p.ok ? [{ media: { create: p.data } }] : []))
				}
			}
		});
	} catch (error) {
		console.error('Erreur ajout des documents du soin:', error);
		await discardUploads('careDocument', keys, care.catId);
		return {
			success: false,
			error: 'Les documents n’ont pas pu être enregistrés'
		} satisfies Result;
	}
	return { success: true, message: 'Document ajouté' } satisfies Result;
}
