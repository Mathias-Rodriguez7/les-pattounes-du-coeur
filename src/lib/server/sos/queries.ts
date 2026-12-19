import { isAdminLevel } from '#lib/volunteers/adminRole.ts';
import prisma from '#lib/server/prisma.ts';
import type { Prisma } from '@prisma/client';
import type { AppUser } from '#lib/types/user.ts';
import {
	canHandleSos,
	canSeeReporter,
	canTakeSos,
	canValidateSos
} from '#lib/server/permissions/sos.ts';
import { reportersLabel, sosTitle } from '#lib/sos/display.ts';

const sosSelect = {
	id: true,
	reportedAt: true,
	source: true,
	status: true,
	title: true,
	groupId: true,
	category: true,
	reporters: {
		orderBy: { reportedAt: 'asc' as const },
		select: {
			id: true,
			firstName: true,
			lastName: true,
			phone: true,
			email: true,
			source: true,
			reportedAt: true
		}
	},
	address: true,
	city: true,
	postalCode: true,
	district: true,
	latitude: true,
	longitude: true,
	description: true,
	catCount: true,
	danger: true,
	seenSince: true,
	approachable: true,
	handledById: true,
	handledByName: true,
	handledAt: true,
	closedAt: true,
	dismissReason: true,
	dismissNote: true,
	handledBy: { select: { profil: { select: { firstName: true, lastName: true } } } },
	// Les bénévoles en renfort
	helpers: {
		orderBy: { createdAt: 'asc' as const },
		select: {
			volunteerId: true,
			volunteer: { select: { profil: { select: { firstName: true, lastName: true } } } }
		}
	},
	cats: {
		select: { id: true, name: true, catNumber: true, status: true },
		orderBy: { createdAt: 'asc' as const }
	}
} satisfies Prisma.SosSelect;

type SosRow = Prisma.SosGetPayload<{ select: typeof sosSelect }>;

/**
 * Ce que la page reçoit d'un SOS : le contact retiré si l'utilisatrice n'a pas le droit de le voir
 * (retiré ICI, côté serveur : il n'arrive jamais dans le navigateur), et ses droits calculés.
 */
function toView(sos: SosRow, user: AppUser) {
	const { handledBy, helpers, reporters, ...rest } = sos;
	const rights = { ...rest, helperIds: helpers.map((helper) => helper.volunteerId) };
	const showReporter = canSeeReporter(user, rights);
	return {
		...rest,
		/** Le titre affiché (celui choisi à la main, sinon l'adresse) ; `title` : celui choisi */
		displayTitle: sosTitle(sos),
		/** « Inès B. +1 » */
		reportersLabel: reportersLabel(reporters),
		// Le nom de famille réduit à l'initiale et le contact retirés pour les autres
		reporters: reporters.map((reporter) => ({
			...reporter,
			lastName: showReporter ? reporter.lastName : `${reporter.lastName.charAt(0)}.`,
			phone: showReporter ? reporter.phone : null,
			email: showReporter ? reporter.email : null
		})),
		helperIds: rights.helperIds,
		helpers: helpers.map((helper) => ({
			id: helper.volunteerId,
			name: `${helper.volunteer.profil.firstName} ${helper.volunteer.profil.lastName}`
		})),
		// Son compte supprimé : le nom gardé dans le SOS
		handledByName: handledBy
			? `${handledBy.profil.firstName} ${handledBy.profil.lastName}`
			: sos.handledByName,
		canSeeReporter: showReporter,
		canTake: canTakeSos(user, rights),
		canValidate: canValidateSos(user, rights),
		canHandle: canHandleSos(user, rights)
	};
}

export type SosView = ReturnType<typeof toView>;

/** Les SOS qu'elle peut voir : tous pour l'admin ; sans ceux encore à valider pour les autres */
const visibleTo = (user: AppUser): Prisma.SosWhereInput =>
	isAdminLevel(user.role) ? {} : { status: { not: 'PENDING' } };

/** La page SOS : les SOS qu'elle peut voir, les plus récents en haut */
export async function listSos(user: AppUser) {
	const rows = await prisma.sos.findMany({
		where: visibleTo(user),
		select: sosSelect,
		orderBy: { reportedAt: 'desc' }
	});
	return rows.map((row) => toView(row, user));
}

/** Les SOS des chats de la page Chats (carte « Signalement »), en une requête, par id */
export async function sosViewsByIds(ids: string[], user: AppUser) {
	const unique = [...new Set(ids)];
	if (unique.length === 0) return new Map<string, SosView>();
	const rows = await prisma.sos.findMany({
		where: { id: { in: unique }, ...visibleTo(user) },
		select: sosSelect
	});
	return new Map(rows.map((row) => [row.id, toView(row, user)]));
}

/** La pastille du menu : les SOS à prendre, et pour l'admin aussi ceux à valider */
export function countNewSos(user: AppUser) {
	return prisma.sos.count({
		where: { status: { in: isAdminLevel(user.role) ? ['PENDING', 'NEW'] : ['NEW'] } }
	});
}

/**
 * Les SOS auxquels on peut rattacher un chat existant (fiche du chat) : ceux que
 * l'utilisatrice traite (tous pour l'admin), sauf les « sans suite »
 */
export async function linkableSosOptions(user: AppUser) {
	const rows = await prisma.sos.findMany({
		where: {
			status: { in: ['IN_PROGRESS', 'CLOSED'] },
			...(isAdminLevel(user.role)
				? {}
				: { OR: [{ handledById: user.id }, { helpers: { some: { volunteerId: user.id } } }] })
		},
		orderBy: { reportedAt: 'desc' },
		take: 100,
		select: {
			id: true,
			reportedAt: true,
			title: true,
			district: true,
			reporters: {
				orderBy: { reportedAt: 'asc' },
				select: { firstName: true, lastName: true }
			},
			address: true,
			postalCode: true,
			city: true
		}
	});
	return rows;
}

export type LinkableSos = Awaited<ReturnType<typeof linkableSosOptions>>[number];
