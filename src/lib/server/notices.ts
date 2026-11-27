import { fail, type RequestEvent } from '@sveltejs/kit';
import { z } from 'zod';
import prisma from '#lib/server/prisma.ts';
import { hasAdminRole } from '#lib/server/permissions/roles.ts';
import { catsAtHome } from '#lib/server/hosts/stop.ts';
import type { NoticeItem } from '#lib/departure/plan.ts';
import type { AppUser } from '#lib/types/user.ts';

// Les avis en tête du dashboard des admins : le départ d'une bénévole (ce qui a été rendu) et
// les demandes d'arrêt des FA. Visibles 30 jours, ou jusqu'à ce que l'admin clique « J'ai vu » ;
// une demande d'arrêt FA réglée (FA supprimée ou demande annulée) disparaît d'elle-même.

const NOTICE_DAYS = 30;

export type StaffNoticeView = {
	id: string;
	kind: 'VOLUNTEER_LEFT' | 'HOST_STOP_REQUESTED';
	personName: string;
	createdAt: Date;
	/** Départ : ce qui a été rendu */
	items: NoticeItem[];
	/** Arrêt FA : sa fiche, et les chats encore chez elle (relus à chaque affichage) */
	hostId: string | null;
	catsAtHome: { id: string; label: string }[];
};

export async function staffNoticesFor(user: AppUser): Promise<StaffNoticeView[]> {
	if (!hasAdminRole(user)) return [];
	const since = new Date(Date.now() - NOTICE_DAYS * 24 * 60 * 60 * 1000);
	const notices = await prisma.staffNotice.findMany({
		where: {
			closedAt: null,
			createdAt: { gte: since },
			dismissals: { none: { volunteerId: user.id } }
		},
		orderBy: { createdAt: 'desc' },
		select: { id: true, kind: true, personName: true, createdAt: true, items: true, hostId: true }
	});
	return Promise.all(
		notices.map(async (notice) => ({
			...notice,
			items: (Array.isArray(notice.items) ? notice.items : []) as unknown as NoticeItem[],
			catsAtHome:
				notice.kind === 'HOST_STOP_REQUESTED' && notice.hostId
					? await catsAtHome(notice.hostId)
					: []
		}))
	);
}

const dismissSchema = z.object({ noticeId: z.uuid() });

/** « J'ai vu » : l'avis ne s'affiche plus pour cette admin */
export async function dismissNoticeAction({ request, locals }: RequestEvent) {
	if (!hasAdminRole(locals.user)) return fail(403, { success: false, error: 'Non autorisé' });
	const parsed = dismissSchema.safeParse(Object.fromEntries(await request.formData()));
	if (!parsed.success) return fail(400, { success: false, error: 'Avis invalide' });

	await prisma.staffNoticeDismissal.upsert({
		where: {
			noticeId_volunteerId: { noticeId: parsed.data.noticeId, volunteerId: locals.user!.id }
		},
		create: { noticeId: parsed.data.noticeId, volunteerId: locals.user!.id },
		update: {}
	});
	return { success: true };
}
