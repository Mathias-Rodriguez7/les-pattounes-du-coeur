import { fail, type RequestEvent } from '@sveltejs/kit';
import { z } from 'zod';
import prisma from '#lib/server/prisma.ts';
import { hasAdminRole } from '#lib/server/permissions/roles.ts';

// Supprimer une candidature (doublon, spam…) : admin seulement. Ses référentes partent avec
// (FormAssignee en cascade) ; une adoption déjà faite n'est pas touchée (elle ne dépend pas
// du formulaire).

const schema = z.object({ formId: z.uuid('Formulaire introuvable') });

export async function deleteFormAction({ request, locals }: RequestEvent) {
	if (!hasAdminRole(locals.user)) {
		return fail(403, { success: false, error: 'Réservé aux admins' });
	}
	const parsed = schema.safeParse(Object.fromEntries(await request.formData()));
	if (!parsed.success) return fail(400, { success: false, error: 'Formulaire introuvable' });

	const deleted = await prisma.form.deleteMany({ where: { id: parsed.data.formId } });
	if (deleted.count === 0) {
		return fail(404, { success: false, error: 'Formulaire introuvable (déjà supprimé ?)' });
	}
	return { success: true, message: 'Formulaire supprimé' };
}
