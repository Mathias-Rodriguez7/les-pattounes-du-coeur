import { isAdminLevel } from '#lib/volunteers/adminRole.ts';
import prisma from '#lib/server/prisma.ts';
import type { FormType, VolunteerRole } from '@prisma/client';

// =====================================================================
// « Mes stats » du dashboard : une carte par rôle.
// - VOLUNTEER (manager, et l'admin dans sa vue « Bénévole ») : ses chats, pris en gestion / adoptés
// - COMMUNICATION : les publications de l'asso, publiés / adoptés (+ son bilan de bénévole)
// - ADMIN : les candidatures et l'accueil des nouvelles (FA, bénévoles), le bilan de l'asso
// La liste de droite : le bilan de l'année en cours.
// =====================================================================

const DAY = 24 * 60 * 60 * 1000;

/** Une décision prise : acceptée ou refusée */
const DECIDED = ['APPROVED' as const, 'REJECTED' as const];

/** La moyenne de délais (en ms), en jours arrondis ; null sans aucun délai */
function averageDays(delays: number[]): number | null {
	if (delays.length === 0) return null;
	return Math.round(delays.reduce((sum, delay) => sum + delay, 0) / delays.length / DAY);
}

/** Un chat en FA : un placement en place ou en pause ; une proposition ou un transfert ne compte pas */
export const IN_HOME_PLACEMENT = {
	status: { in: ['ACTIVE' as const, 'PAUSED' as const] }
};

/** Le nombre par mois, de janvier au mois en cours, + le mois en cours et le total de l'année */
export function monthlySeries(dates: Date[], now: Date) {
	const yearStart = new Date(now.getFullYear(), 0, 1);
	const byMonth = Array.from({ length: now.getMonth() + 1 }, () => 0);
	const inYear = dates.filter((date) => date >= yearStart && date <= now);
	for (const date of inYear) byMonth[date.getMonth()]++;
	return { byMonth, month: byMonth[now.getMonth()], year: inYear.length };
}

/** Ce qu'il faut charger selon le rôle (l'admin a les deux vues : la sienne et celle de bénévole) */
export async function myStatsFor(user: { id: string; role: VolunteerRole }) {
	const [volunteer, communication, admin] = await Promise.all([
		volunteerStats(user.id),
		user.role === 'COMMUNICATION' ? communicationStats() : null,
		isAdminLevel(user.role) ? adminStats() : null
	]);
	const since = await prisma.volunteer.findUnique({
		where: { id: user.id },
		select: { createdAt: true }
	});
	return { since: since?.createdAt ?? null, volunteer, communication, admin };
}

// ---------------------------------------------------------------------
// Bénévole : ses chats
// ---------------------------------------------------------------------
async function volunteerStats(volunteerId: string) {
	const now = new Date();
	const yearStart = new Date(now.getFullYear(), 0, 1);
	// La même période l'an dernier : du 1er janvier à aujourd'hui
	const lastYearStart = new Date(now.getFullYear() - 1, 0, 1);
	const lastYearSameDay = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate());

	// Les chats qu'elle suit ou a suivis (lien en cours ou terminé)
	const followedByHer = {
		OR: [{ volunteers: { some: { volunteerId } } }, { volunteerHistory: { some: { volunteerId } } }]
	};

	const notFree = { status: { not: 'FREE' as const } };

	const [adoptions, links, pastLinks, formsProcessed] = await Promise.all([
		// Les adoptions de ses chats, depuis toujours (une adoption annulée ne compte pas)
		prisma.adoption.findMany({
			where: { status: { not: 'CANCELLED' }, cat: followedByHer },
			select: { createdAt: true }
		}),
		// Ses liens en cours : des chats qu'elle gère cette année, quelle que soit la date de début
		prisma.catVolunteer.findMany({
			where: { volunteerId, cat: notFree },
			select: { catId: true, createdAt: true }
		}),
		// Ses liens terminés : ceux qui couraient encore cette année
		prisma.catVolunteerHistory.findMany({
			where: { volunteerId, endedAt: { gte: yearStart }, cat: notFree },
			select: { catId: true, startedAt: true }
		}),
		// Les candidatures qu'elle a suivies et qui ont été tranchées cette année
		prisma.form.count({
			where: {
				status: { in: DECIDED },
				decidedAt: { gte: yearStart },
				OR: [{ assignedToId: volunteerId }, { assignees: { some: { volunteerId } } }]
			}
		})
	]);

	const adoptionDates = adoptions.map((adoption) => adoption.createdAt);
	const lastYear = adoptionDates.filter(
		(date) => date >= lastYearStart && date <= lastYearSameDay
	).length;
	const adoptionsSeries = monthlySeries(adoptionDates, now);

	return {
		adoptionsTotal: adoptions.length,
		// Comparé à la même période l'an dernier
		adoptionsDelta: adoptionsSeries.year - lastYear,
		adoptions: adoptionsSeries,
		// Le graphique : les chats pris en gestion cette année, mois par mois
		catsTaken: monthlySeries(
			[...links.map((link) => link.createdAt), ...pastLinks.map((link) => link.startedAt)].filter(
				(date) => date >= yearStart
			),
			now
		),
		// La liste : tous les chats qu'elle a gérés à un moment de l'année (un chat = une fois)
		catsFollowed: new Set([...links, ...pastLinks].map((link) => link.catId)).size,
		formsProcessed
	};
}

// ---------------------------------------------------------------------
// Communication : les publications (de toute l'asso : la base ne dit pas qui a publié)
// ---------------------------------------------------------------------
async function communicationStats() {
	const now = new Date();
	const yearStart = new Date(now.getFullYear(), 0, 1);

	const [published, adoptedAfterPublication] = await Promise.all([
		// Les chats publiés cette année, et s'ils ont été adoptés depuis
		prisma.cat.findMany({
			where: { publishedAt: { gte: yearStart } },
			select: {
				publishedAt: true,
				adoptions: { where: { status: { not: 'CANCELLED' } }, select: { id: true }, take: 1 }
			}
		}),
		// Les adoptions de l'année d'un chat qui avait été publié
		prisma.adoption.findMany({
			where: {
				createdAt: { gte: yearStart },
				status: { not: 'CANCELLED' },
				cat: { publishedAt: { not: null } }
			},
			select: { createdAt: true }
		})
	]);

	return {
		published: monthlySeries(
			published.flatMap((cat) => (cat.publishedAt ? [cat.publishedAt] : [])),
			now
		),
		publishedAdopted: published.filter((cat) => cat.adoptions.length > 0).length,
		adoptions: monthlySeries(
			adoptedAfterPublication.map((adoption) => adoption.createdAt),
			now
		)
	};
}

// ---------------------------------------------------------------------
// Admin : les candidatures et l'accueil des nouvelles
// ---------------------------------------------------------------------
async function adminStats() {
	const now = new Date();
	const yearStart = new Date(now.getFullYear(), 0, 1);

	const [received, processed, newHosts, newVolunteers, catsIn, adoptions, freeCats] =
		await Promise.all([
			prisma.form.findMany({
				where: { createdAt: { gte: yearStart } },
				select: { type: true, createdAt: true }
			}),
			// Traitées cette année : acceptées ou refusées
			prisma.form.findMany({
				where: { status: { in: DECIDED }, decidedAt: { gte: yearStart } },
				select: { type: true, createdAt: true, decidedAt: true }
			}),
			prisma.host.count({ where: { createdAt: { gte: yearStart } } }),
			prisma.volunteer.count({ where: { createdAt: { gte: yearStart } } }),
			// Entrés dans l'asso cette année : les chats de l'asso créés cette année, et les chats
			// libres passés en chat asso cette année
			prisma.cat.count({
				where: {
					OR: [
						{ status: { not: 'FREE' }, createdAt: { gte: yearStart }, freeInfo: null },
						{ status: { not: 'FREE' }, freeInfo: { convertedAt: { gte: yearStart } } }
					]
				}
			}),
			// Les adoptions de l'année (une adoption annulée ne compte pas), et l'arrivée du chat
			prisma.adoption.findMany({
				where: { createdAt: { gte: yearStart }, status: { not: 'CANCELLED' } },
				select: {
					createdAt: true,
					cat: { select: { createdAt: true, freeInfo: { select: { convertedAt: true } } } }
				}
			}),
			// Les chats libres enregistrés cette année (stérilisés puis relâchés)
			prisma.freeCatInfo.count({ where: { createdAt: { gte: yearStart } } })
		]);

	// Une sorte de candidature : reçues cette année, et le délai moyen de celles tranchées
	const forms = (type: FormType) => ({
		count: received.filter((form) => form.type === type).length,
		averageDays: averageDays(
			processed.flatMap((form) =>
				form.type === type && form.decidedAt
					? [form.decidedAt.getTime() - form.createdAt.getTime()]
					: []
			)
		)
	});

	return {
		newHosts,
		newVolunteers,
		received: monthlySeries(
			received.map((form) => form.createdAt),
			now
		),
		processed: monthlySeries(
			processed.flatMap((form) => (form.decidedAt ? [form.decidedAt] : [])),
			now
		),
		hostForms: forms('HOST'),
		volunteerForms: forms('VOLUNTEER'),
		catsIn,
		adoptions: {
			count: adoptions.length,
			// De l'arrivée dans l'asso (ou du passage en chat asso) à l'adoption
			averageDays: averageDays(
				adoptions.map(
					({ createdAt, cat }) =>
						createdAt.getTime() - (cat.freeInfo?.convertedAt ?? cat.createdAt).getTime()
				)
			)
		},
		freeCats
	};
}
