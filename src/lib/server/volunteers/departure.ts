import { ADMIN_LEVEL_ROLES } from '#lib/volunteers/adminRole.ts';
import prisma from '#lib/server/prisma.ts';
import type { Prisma } from '@prisma/client';
import { OPEN_FORM_STATUSES } from '#lib/constants/forms.ts';
import { sosTitle } from '#lib/sos/display.ts';
import { shortName } from '#lib/server/tasks.ts';
import { planDeparture, type DepartureSource, type NoticeItem } from '#lib/departure/plan.ts';
import { sendVolunteerLeftEmail } from '#lib/server/mailer.ts';

// Le départ d'une bénévole (elle supprime son compte, ou une admin le fait) : ce qu'elle suivait
// est rendu à l'association, les admins sont prévenues (mail + avis du dashboard), puis son
// compte bénévole est supprimé. Son prénom et son nom restent dans l'historique des SOS.
// Si elle est aussi FA, seule la partie bénévole part : sa fiche FA ne change pas.

/** Comment s'appelle une demande dans l'avis : « Candidature FA · Marie D. » */
const FORM_LABEL = {
	ADOPTION_SPECIFIC: 'Demande d’adoption',
	ADOPTION_FLEXIBLE: 'Demande d’adoption',
	VOLUNTEER: 'Candidature bénévole',
	HOST: 'Candidature FA',
	COLAB: 'Collaboration',
	OTHER: 'Demande'
} as const;

const personSelect = { profil: { select: { firstName: true, lastName: true } } } as const;
const fullName = (profil: { firstName: string; lastName: string }) =>
	`${profil.firstName} ${profil.lastName}`.trim();
const short = (profil: { firstName: string; lastName: string }) =>
	shortName(profil.firstName, profil.lastName);

/** Tout ce que la bénévole suit encore, lu en base */
async function loadDeparture(volunteerId: string) {
	const volunteer = await prisma.volunteer.findUnique({
		where: { id: volunteerId },
		select: {
			id: true,
			role: true,
			profilId: true,
			profil: {
				select: {
					firstName: true,
					lastName: true,
					host: { select: { id: true } },
					_count: { select: { adoptions: true } }
				}
			}
		}
	});
	if (!volunteer) return null;

	const [adminCount, catLinks, sosList, forms] = await Promise.all([
		prisma.volunteer.count({ where: { role: 'ADMIN' } }),
		prisma.catVolunteer.findMany({
			where: { volunteerId },
			select: {
				cat: {
					select: {
						id: true,
						name: true,
						catNumber: true,
						volunteers: {
							where: { volunteerId: { not: volunteerId } },
							select: { volunteer: { select: personSelect } }
						},
						_count: { select: { adoptions: { where: { status: 'TRIAL' } } } }
					}
				}
			}
		}),
		prisma.sos.findMany({
			where: { handledById: volunteerId, status: 'IN_PROGRESS' },
			select: {
				id: true,
				title: true,
				address: true,
				city: true,
				district: true,
				reportedAt: true,
				helpers: {
					orderBy: { createdAt: 'asc' },
					select: { volunteerId: true, volunteer: { select: personSelect } }
				}
			}
		}),
		prisma.form.findMany({
			where: {
				status: { in: OPEN_FORM_STATUSES },
				OR: [{ assignedToId: volunteerId }, { assignees: { some: { volunteerId } } }]
			},
			select: {
				id: true,
				type: true,
				data: true,
				assignedToId: true,
				assignedTo: { select: personSelect },
				assignees: {
					orderBy: { createdAt: 'asc' },
					select: { volunteerId: true, volunteer: { select: personSelect } }
				}
			}
		})
	]);

	const source: DepartureSource = {
		isAdmin: volunteer.role === 'ADMIN',
		adminCount,
		cats: catLinks.map(({ cat }) => ({
			id: cat.id,
			label: cat.name ?? cat.catNumber ?? 'Chat sans nom',
			otherVolunteers: cat.volunteers.map((link) => short(link.volunteer.profil)),
			inTrial: cat._count.adoptions > 0
		})),
		sos: sosList.map((sos) => ({
			id: sos.id,
			label: sosTitle(sos),
			helpers: sos.helpers.map((helper) => ({
				id: helper.volunteerId,
				name: short(helper.volunteer.profil)
			}))
		})),
		forms: forms.map((form) => {
			const data = (form.data ?? {}) as Record<string, unknown>;
			// Les autres personnes qui la suivent : la responsable (si ce n'est pas elle), puis
			// les admins qui la suivent
			const others = [
				...(form.assignedToId && form.assignedToId !== volunteerId && form.assignedTo
					? [{ id: form.assignedToId, name: short(form.assignedTo.profil) }]
					: []),
				...form.assignees
					.filter((a) => a.volunteerId !== volunteerId && a.volunteerId !== form.assignedToId)
					.map((a) => ({ id: a.volunteerId, name: short(a.volunteer.profil) }))
			];
			return {
				id: form.id,
				label: `${FORM_LABEL[form.type]} · ${shortName(data.firstName, data.lastName)}`,
				others
			};
		})
	};

	return {
		volunteer,
		name: fullName(volunteer.profil),
		isHost: !!volunteer.profil.host,
		source,
		formsAssignedToHer: new Set(
			forms.filter((form) => form.assignedToId === volunteerId).map((form) => form.id)
		)
	};
}

/** Ce que la bénévole verra avant de confirmer (null : compte introuvable) */
export async function previewDeparture(volunteerId: string) {
	const loaded = await loadDeparture(volunteerId);
	if (!loaded) return null;
	const plan = planDeparture(loaded.source);
	return {
		blocked: plan.ok ? null : plan.blocked,
		items: plan.ok ? plan.items : [],
		isHost: loaded.isHost
	};
}

export type DepartureResult = { ok: true; name: string } | { ok: false; error: string };

/**
 * Le départ, appliqué. `by` : l'admin qui supprime le compte (absent : la bénévole elle-même).
 * Les mails partent après : un échec d'envoi n'annule pas le départ (noté dans les logs).
 */
export async function executeDeparture(
	volunteerId: string,
	by?: { id: string; name: string }
): Promise<DepartureResult> {
	const loaded = await loadDeparture(volunteerId);
	if (!loaded) return { ok: false, error: 'Compte introuvable' };
	const plan = planDeparture(loaded.source);
	if (!plan.ok) return { ok: false, error: plan.blocked };

	const { volunteer, name, isHost } = loaded;
	const now = new Date();

	await prisma.$transaction(async (tx) => {
		// 1. Les SOS terminés qu'elle a traités gardent son nom
		await tx.sos.updateMany({
			where: { handledById: volunteerId, status: { in: ['CLOSED', 'DISMISSED'] } },
			data: { handledByName: name }
		});
		// 2. Les SOS en cours : la renfort reprend, sinon retour dans le pool
		for (const sos of loaded.source.sos) {
			const taker = plan.sosTakers[sos.id];
			if (taker) {
				await tx.sosHelper.deleteMany({ where: { sosId: sos.id, volunteerId: taker } });
				await tx.sos.update({
					where: { id: sos.id },
					data: { handledById: taker, handledAt: now }
				});
			} else {
				await tx.sos.update({
					where: { id: sos.id },
					data: { status: 'NEW', handledById: null, handledAt: null }
				});
			}
		}
		// 3. Les demandes dont elle était responsable : une autre personne, ou à assigner (et une
		//    demande « en cours » sans personne repasse « en attente »)
		for (const formId of loaded.formsAssignedToHer) {
			const taker = plan.formTakers[formId];
			await tx.form.update({
				where: { id: formId },
				data: taker
					? { assignedToId: taker }
					: { assignedToId: null, status: 'PENDING', decidedAt: null }
			});
			if (taker) await tx.formAssignee.deleteMany({ where: { formId, volunteerId: taker } });
		}
		// 4. Elle ne suit plus aucun chat (les autres bénévoles restent)
		await tx.catVolunteer.deleteMany({ where: { volunteerId } });
		// 5. L'avis pour les admins (en tête du dashboard, 30 jours)
		await tx.staffNotice.create({
			data: {
				kind: 'VOLUNTEER_LEFT',
				personName: name,
				items: plan.items as unknown as Prisma.InputJsonValue
			}
		});
		// 6. Le compte bénévole : supprimé (sessions, renforts, suivis de demandes avec lui)
		await tx.volunteer.delete({ where: { id: volunteerId } });
		// 7. La personne elle-même : effacée si elle n'a plus aucune autre place dans
		//    l'association (ni FA, ni adoptante)
		if (!isHost && volunteer.profil._count.adoptions === 0) {
			await tx.profil.delete({ where: { id: volunteer.profilId } });
		}
	});

	await notifyAdmins({ name, items: plan.items, isHost, by });
	return { ok: true, name };
}

/** Le mail à chaque admin (nominatif) */
async function notifyAdmins({
	name,
	items,
	isHost,
	by
}: {
	name: string;
	items: NoticeItem[];
	isHost: boolean;
	by?: { id: string; name: string };
}) {
	const admins = await prisma.volunteer.findMany({
		where: { role: { in: [...ADMIN_LEVEL_ROLES] } },
		select: { profil: { select: { firstName: true, email: true } } }
	});
	await Promise.all(
		admins.map(async ({ profil }) => {
			try {
				await sendVolunteerLeftEmail({
					to: profil.email,
					adminFirstName: profil.firstName,
					personName: name,
					items,
					isHost,
					byName: by?.name
				});
			} catch (error) {
				console.error('Erreur envoi mail départ bénévole :', error);
			}
		})
	);
}
