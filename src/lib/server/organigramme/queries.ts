// src/lib/server/organigramme/queries.ts
import prisma from '#lib/server/prisma.ts';
import { buildOrganigramme } from '#lib/organigramme/build.ts';

/** L'organigramme et la vue Fonctionnement, pour toutes les bénévoles connectées */
export async function loadOrganigramme() {
	const [volunteers, poles, duties] = await Promise.all([
		prisma.volunteer.findMany({
			// Celles qui ont arrêté (STOP) n'apparaissent plus
			where: { OR: [{ actif: null }, { actif: { not: 'STOP' } }] },
			select: {
				id: true,
				role: true,
				bureauRole: true,
				profil: { select: { firstName: true, lastName: true, phone: true, email: true } },
				poles: { select: { poleId: true, isLead: true, fonction: true } }
			}
		}),
		prisma.pole.findMany({
			select: { id: true, name: true, color: true, order: true, icon: true }
		}),
		prisma.orgDuty.findMany({
			select: {
				id: true,
				section: true,
				order: true,
				title: true,
				detail: true,
				note: true,
				link: true,
				icon: true,
				actor: true,
				items: true,
				targetStepId: true,
				poleId: true,
				people: { select: { volunteerId: true } }
			}
		})
	]);
	return buildOrganigramme(volunteers, poles, duties);
}

/** Les bénévoles qu'on peut placer dans l'organigramme (admin) : toutes sauf celles parties */
export async function organigrammeChoices() {
	const volunteers = await prisma.volunteer.findMany({
		where: { OR: [{ actif: null }, { actif: { not: 'STOP' } }] },
		select: { id: true, profil: { select: { firstName: true, lastName: true } } },
		orderBy: [{ profil: { firstName: 'asc' } }, { profil: { lastName: 'asc' } }]
	});
	return volunteers.map((v) => ({ id: v.id, name: `${v.profil.firstName} ${v.profil.lastName}` }));
}
