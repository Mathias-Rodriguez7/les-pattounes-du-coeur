// La tâche de conservation des données : chaque nuit, les données arrivées au bout de leur durée
// (policy.ts) sont anonymisées ou supprimées.
//
// ⚠️ Irréversible. Par défaut, la tâche SIMULE : elle écrit dans les logs ce qu'elle ferait,
// sans rien toucher. Elle n'agit que si RETENTION_APPLY=true dans les variables d'environnement.
//
// Ce qui est gardé : l'histoire des chats (placements, adoptions, soins), les SOS et leurs lieux,
// les demandes pour les statistiques — mais sans plus aucune identité dedans.
import prisma from '#lib/server/prisma.ts';
import { deleteFiles } from '#lib/server/storage.ts';
import {
	anonymousProfile,
	canAnonymizeProfile,
	isAnonymousEmail,
	isApplicationExpired,
	RETENTION_YEARS,
	yearsBefore
} from './policy.ts';

export type RetentionReport = {
	applied: boolean;
	profiles: number;
	adoptionDocuments: number;
	applications: number;
	sosReporters: number;
	sosHandlerNames: number;
	blacklistEntries: number;
};

/** Personnes (adoptantes, FA) dont toutes les places ont dépassé leur durée */
async function expiredProfiles(now: Date) {
	const profiles = await prisma.profil.findMany({
		where: { volunteer: { is: null }, NOT: { email: { endsWith: '@anonyme.invalid' } } },
		select: {
			id: true,
			email: true,
			updatedAt: true,
			host: { select: { id: true, actif: true, stoppedAt: true } },
			adoptions: {
				select: {
					id: true,
					status: true,
					endDate: true,
					cat: { select: { status: true, diedAt: true } }
				}
			},
			_count: { select: { blacklists: { where: { isBlacklisted: true } } } }
		}
	});

	return profiles.filter(
		(profile) =>
			!isAnonymousEmail(profile.email) &&
			canAnonymizeProfile(
				{
					isVolunteer: false,
					host: profile.host,
					adoptions: profile.adoptions,
					isBlacklisted: profile._count.blacklists > 0,
					updatedAt: profile.updatedAt
				},
				now
			)
	);
}

/** Lance la tâche. apply = false : simulation (rien n'est modifié) */
export async function applyRetention({
	apply,
	now = new Date()
}: {
	apply: boolean;
	now?: Date;
}): Promise<RetentionReport> {
	// ---------- Ce qui est arrivé au bout de sa durée ----------
	const profiles = await expiredProfiles(now);
	const adoptionIds = profiles.flatMap((profile) => profile.adoptions.map((a) => a.id));
	const hostIds = profiles.flatMap((profile) => (profile.host ? [profile.host.id] : []));

	// Les contrats et retours d'adoption : ils portent le nom de l'adoptant
	const adoptionDocuments = await prisma.catDocument.findMany({
		where: { adoptionId: { in: adoptionIds } },
		select: { id: true, media: { select: { id: true, storageKey: true, isPrivate: true } } }
	});

	const forms = (
		await prisma.form.findMany({
			where: { NOT: { email: { endsWith: '@anonyme.invalid' } } },
			select: { id: true, type: true, decidedAt: true, updatedAt: true }
		})
	).filter((form) => isApplicationExpired(form, now));

	// SOS clos (ou écartés) depuis plus d'un an : les coordonnées des personnes qui ont signalé
	const sosClosedBefore = (years: number) => ({
		status: { in: ['CLOSED', 'DISMISSED'] as ('CLOSED' | 'DISMISSED')[] },
		OR: [
			{ closedAt: { lte: yearsBefore(now, years) } },
			{ closedAt: null, updatedAt: { lte: yearsBefore(now, years) } }
		]
	});
	const sosReporters = await prisma.sosReporter.findMany({
		where: {
			sos: sosClosedBefore(RETENTION_YEARS.sosReporter),
			OR: [{ phone: { not: null } }, { email: { not: null } }, { NOT: { firstName: 'Anonyme' } }]
		},
		select: { id: true }
	});
	const sosHandlerNames = await prisma.sos.findMany({
		where: { ...sosClosedBefore(RETENTION_YEARS.sosHandlerName), handledByName: { not: null } },
		select: { id: true }
	});

	// Blacklist : une personne sort de la liste 20 ans après sa DERNIÈRE inscription
	const blacklistGroups = await prisma.blacklistHistoric.groupBy({
		by: ['email'],
		_max: { createdAt: true }
	});
	const expiredEmails = blacklistGroups
		.filter(
			(group) =>
				group._max.createdAt && group._max.createdAt <= yearsBefore(now, RETENTION_YEARS.blacklist)
		)
		.map((group) => group.email);
	const blacklistEntries = await prisma.blacklistHistoric.count({
		where: { email: { in: expiredEmails } }
	});

	const report: RetentionReport = {
		applied: apply,
		profiles: profiles.length,
		adoptionDocuments: adoptionDocuments.length,
		applications: forms.length,
		sosReporters: sosReporters.length,
		sosHandlerNames: sosHandlerNames.length,
		blacklistEntries
	};

	if (!apply) return report;

	// ---------- Anonymisation / suppression ----------
	await prisma.$transaction(async (tx) => {
		for (const profile of profiles) {
			await tx.profil.update({ where: { id: profile.id }, data: anonymousProfile(profile.id) });
		}
		// La FA : son logement, ses textes libres
		await tx.host.updateMany({
			where: { id: { in: hostIds } },
			data: {
				homeDescription: '',
				presence: '',
				outsideDescription: null,
				otherAnimalsAtHome: null,
				additionalInformation: null,
				stopActivity: null
			}
		});
		// L'adoption reste dans l'histoire du chat, sans le motif d'annulation (texte libre)
		await tx.adoption.updateMany({
			where: { id: { in: adoptionIds } },
			data: { cancelReason: null }
		});
		await tx.applicationLink.deleteMany({ where: { profilId: { in: profiles.map((p) => p.id) } } });

		await tx.catDocument.deleteMany({ where: { id: { in: adoptionDocuments.map((d) => d.id) } } });
		await tx.media.deleteMany({ where: { id: { in: adoptionDocuments.map((d) => d.media.id) } } });

		// Les demandes restent pour les statistiques (type, statut, dates, chat), sans leur contenu
		await tx.form.updateMany({
			where: { id: { in: forms.map((form) => form.id) } },
			data: { email: `demande@anonyme.invalid`, data: {}, notes: null }
		});

		await tx.sosReporter.updateMany({
			where: { id: { in: sosReporters.map((reporter) => reporter.id) } },
			data: { firstName: 'Anonyme', lastName: '', phone: null, email: null }
		});
		await tx.sos.updateMany({
			where: { id: { in: sosHandlerNames.map((sos) => sos.id) } },
			data: { handledByName: null }
		});

		await tx.blacklistHistoric.deleteMany({ where: { email: { in: expiredEmails } } });
	});

	// Les fichiers, APRÈS la base (deleteFiles ne lève pas d'erreur : au pire un fichier orphelin)
	await deleteFiles(adoptionDocuments.map((document) => document.media));

	return report;
}

/** Une ligne pour les logs du serveur */
export function describeReport(report: RetentionReport): string {
	const parts = [
		`${report.profiles} personne(s) anonymisée(s)`,
		`${report.adoptionDocuments} document(s) d'adoption supprimé(s)`,
		`${report.applications} demande(s) vidée(s)`,
		`${report.sosReporters} signalant(s) SOS anonymisé(s)`,
		`${report.sosHandlerNames} nom(s) de bénévole retiré(s) des SOS`,
		`${report.blacklistEntries} inscription(s) blacklist supprimée(s)`
	];
	return `${report.applied ? '' : 'SIMULATION (RETENTION_APPLY≠true) : '}${parts.join(', ')}`;
}
