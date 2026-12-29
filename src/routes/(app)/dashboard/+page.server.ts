import { IN_CARE_STATUSES } from '#lib/constants/cat.ts';
import type { Actions, PageServerLoad } from './$types';
import { error } from '@sveltejs/kit';
import { requireUser } from '#lib/server/permissions/roles.ts';
import prisma from '#lib/server/prisma.ts';
import { resumeTaskAction, snoozeTaskAction, snoozesOf, tasksFor } from '#lib/server/tasks.ts';
import { IN_HOME_PLACEMENT, monthlySeries, myStatsFor } from '#lib/server/dashboard/myStats.ts';
import { dismissNoticeAction, staffNoticesFor } from '#lib/server/notices.ts';

export const load: PageServerLoad = async ({ locals }) => {
	const user = requireUser(locals);

	try {
		// Les stats ET les tâches, en parallèle
		const [stats, myStats, myTasks, mySnoozes, notices] = await Promise.all([
			getAssociationStats(),
			// « Mes stats » : selon son rôle
			myStatsFor(user),
			// « À faire » : ce qu'il y a à faire, calculé à partir des données
			tasksFor(user),
			// Ce qu'elle a mis de côté (« Plus tard »)
			snoozesOf(user.id),
			// Les avis des admins : départs de bénévoles, demandes d'arrêt des FA
			staffNoticesFor(user)
		]);

		return {
			user,
			myTasks,
			mySnoozes,
			stats,
			myStats,
			notices
		};
	} catch (err) {
		console.error('Dashboard load error:', err);
		error(500, 'Erreur lors du chargement du dashboard');
	}
};

// « Plus tard » : mettre une tâche de côté pour soi, ou la reprendre
export const actions: Actions = {
	snoozeTask: snoozeTaskAction,
	resumeTask: resumeTaskAction,
	dismissNotice: dismissNoticeAction
};

// ============================================
// STATS - ASSOCIATION (same for all roles)
// ============================================

async function getAssociationStats() {
	const now = new Date();
	const yearStart = new Date(now.getFullYear(), 0, 1);

	const [adoptions, adoptedBeforeSite, catsIn, catsInHost, hostsWithCat] = await Promise.all([
		// Les adoptions de l'année, à LEUR date (une adoption annulée, chat revenu, ne compte pas)
		prisma.adoption.findMany({
			where: { adoptedAt: { gte: yearStart }, status: { not: 'CANCELLED' } },
			select: { adoptedAt: true }
		}),
		// Les chats repris des anciens tableaux, adoptés sans adoption enregistrée
		prisma.cat.findMany({
			where: { status: 'ADOPTED', adoptedAt: { gte: yearStart } },
			select: { adoptedAt: true }
		}),
		// Les chats entrés à l'association cette année (les chats libres n'en font pas partie)
		prisma.cat.findMany({
			where: { createdAt: { gte: yearStart }, status: { not: 'FREE' } },
			select: { createdAt: true }
		}),
		// Les chats en FA en ce moment (un chat en transfert dans deux FA compte une fois)
		prisma.cat.count({
			where: {
				status: { in: [...IN_CARE_STATUSES] },
				placements: { some: IN_HOME_PLACEMENT }
			}
		}),
		// Les FA actives qui accueillent au moins un chat
		prisma.host.count({ where: { actif: 'ACTIVE', placements: { some: IN_HOME_PLACEMENT } } })
	]);

	return {
		adoptions: monthlySeries(
			[
				...adoptions.map((adoption) => adoption.adoptedAt),
				...adoptedBeforeSite.flatMap((cat) => (cat.adoptedAt ? [cat.adoptedAt] : []))
			],
			now
		),
		catsIn: monthlySeries(
			catsIn.map((cat) => cat.createdAt),
			now
		),
		catsInHost,
		hostsWithCat
	};
}
