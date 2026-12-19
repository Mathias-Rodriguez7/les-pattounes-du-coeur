import prisma from '#lib/server/prisma.ts';
import type { AppUser } from '#lib/types/user.ts';
import { hasAdminRole } from '#lib/server/permissions/roles.ts';

const CAT_CREATOR_ROLES: AppUser['role'][] = ['ADMIN', 'CO_ADMIN', 'MANAGER', 'COMMUNICATION'];

/**
 * Créer un chat, ou ouvrir sa fiche en modification : toute bénévole connectée, quel que soit
 * son rôle. (Modifier un chat précis demande en plus canManageCat.)
 */
export function canCreateCat(user: AppUser | null | undefined): user is AppUser {
	return !!user && CAT_CREATOR_ROLES.includes(user.role);
}

/**
 * ADMIN : tous les chats. Les autres : seulement les chats auxquels ils sont associés
 * (et pour une COMMUNICATION, ceux dont la publication est demandée).
 * Renvoie aussi false si le chat n'existe pas.
 */
export async function canManageCat(user: AppUser, catId: string): Promise<boolean> {
	if (hasAdminRole(user)) {
		return (await prisma.cat.count({ where: { id: catId } })) > 0;
	}

	// Une bénévole COMMUNICATION : aussi les chats dont la publication est demandée
	// (elle peut les modifier avant de valider)
	if (user.role === 'COMMUNICATION') {
		const requested = await prisma.cat.count({
			where: { id: catId, publicationRequestedAt: { not: null } }
		});
		if (requested > 0) return true;
	}

	const link = await prisma.catVolunteer.findFirst({
		where: { catId, volunteerId: user.id },
		select: { catId: true }
	});
	return link !== null;
}
