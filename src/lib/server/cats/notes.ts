import { fail, type RequestEvent } from '@sveltejs/kit';
import { z } from 'zod';
import prisma from '#lib/server/prisma.ts';
import { hasAdminRole } from '#lib/server/permissions/roles.ts';
import type { AppUser } from '#lib/types/user.ts';

// Les notes internes d'un chat (signalement n°9) : un fil de commentaires, la plus récente en
// haut. Les lisent et en écrivent : les admins, les bénévoles du chat et la communication.
// Chacune supprime les siennes ; une admin peut en supprimer n'importe laquelle.
// Jamais sur le site public. Les droits sont relus en base à chaque fois.

export const CAT_NOTE_MAX = 5000;

const addSchema = z.object({
	catId: z.uuid('Chat invalide'),
	body: z
		.string()
		.trim()
		.min(1, 'Écrivez votre note')
		.max(CAT_NOTE_MAX, `${CAT_NOTE_MAX} caractères au plus`)
});
const deleteSchema = z.object({ noteId: z.uuid('Note invalide') });

/** Lire et écrire les notes de ce chat : admin, communication, ou bénévole du chat */
export async function canUseCatNotes(user: AppUser, catId: string): Promise<boolean> {
	if (hasAdminRole(user) || user.role === 'COMMUNICATION') {
		return (await prisma.cat.count({ where: { id: catId } })) > 0;
	}
	const link = await prisma.catVolunteer.findFirst({
		where: { catId, volunteerId: user.id },
		select: { catId: true }
	});
	return link !== null;
}

/** Ce que la fiche affiche d'une note */
export const catNoteSelect = {
	id: true,
	catId: true,
	authorId: true,
	authorName: true,
	body: true,
	createdAt: true
} as const;

/** Les notes de ces chats, la plus récente en haut (à n'appeler que pour des chats autorisés) */
export async function notesByCat(catIds: string[]) {
	const notes = await prisma.catNote.findMany({
		where: { catId: { in: catIds } },
		orderBy: { createdAt: 'desc' },
		select: catNoteSelect
	});
	const byCat = new Map<string, typeof notes>();
	for (const note of notes) {
		byCat.set(note.catId, [...(byCat.get(note.catId) ?? []), note]);
	}
	return byCat;
}

async function readForm(request: Request) {
	return Object.fromEntries(await request.formData());
}

/** Ajouter une note */
export async function addCatNoteAction({ request, locals }: RequestEvent) {
	const user = locals.user;
	if (!user) return fail(401, { success: false, error: 'Non connecté' });
	const parsed = addSchema.safeParse(await readForm(request));
	if (!parsed.success) {
		return fail(400, { success: false, error: parsed.error.issues[0]?.message ?? 'Note invalide' });
	}
	const { catId, body } = parsed.data;
	if (!(await canUseCatNotes(user, catId))) {
		return fail(403, { success: false, error: 'Vous n’avez pas accès aux notes de ce chat' });
	}
	await prisma.catNote.create({
		data: {
			catId,
			body,
			authorId: user.id,
			authorName: `${user.profil.firstName} ${user.profil.lastName}`.trim()
		}
	});
	return { success: true, message: 'Note ajoutée' };
}

/** Supprimer une note : la sienne, ou n'importe laquelle pour une admin */
export async function deleteCatNoteAction({ request, locals }: RequestEvent) {
	const user = locals.user;
	if (!user) return fail(401, { success: false, error: 'Non connecté' });
	const parsed = deleteSchema.safeParse(await readForm(request));
	if (!parsed.success) return fail(400, { success: false, error: 'Note invalide' });

	const note = await prisma.catNote.findUnique({
		where: { id: parsed.data.noteId },
		select: { id: true, authorId: true }
	});
	if (!note) return fail(404, { success: false, error: 'Note introuvable (déjà supprimée ?)' });
	if (note.authorId !== user.id && !hasAdminRole(user)) {
		return fail(403, { success: false, error: 'Vous ne pouvez supprimer que vos notes' });
	}
	await prisma.catNote.delete({ where: { id: note.id } });
	return { success: true, message: 'Note supprimée' };
}
