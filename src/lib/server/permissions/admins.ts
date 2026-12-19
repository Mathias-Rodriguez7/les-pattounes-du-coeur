import prisma from '#lib/server/prisma.ts';
import { hasAdminRole } from './roles.ts';
import { mayManageAdmins } from '#lib/volunteers/adminRole.ts';
import type { AppUser } from '#lib/types/user.ts';

/**
 * Peut-elle donner ou retirer le rôle admin, et modifier le bureau ? Les membres du bureau,
 * ou toutes les admins tant que le bureau est vide (règle : lib/volunteers/adminRole.ts)
 */
export async function canManageAdmins(user: AppUser | null | undefined): Promise<boolean> {
	if (!user || !hasAdminRole(user)) return false;
	const bureau = await prisma.volunteer.findMany({
		where: { bureauRole: { not: null } },
		select: { id: true }
	});
	return mayManageAdmins(
		{ id: user.id, isAdmin: true },
		bureau.map((member) => member.id)
	);
}
