import { IN_CARE_STATUSES } from '#lib/constants/cat.ts';
import { fail, type RequestEvent } from '@sveltejs/kit';
import prisma from '#lib/server/prisma.ts';
import type { TaskUrgency } from '#lib/constants/tasks.ts';
import { MAX_SNOOZE_DAYS, type TaskSnoozeView } from '#lib/tasks/snooze.ts';
import { resumeTaskSchema, snoozeTaskSchema } from '#lib/schemas/taskSnooze.ts';
import { OPEN_FORM_STATUSES } from '#lib/constants/forms.ts';
import type { AppUser } from '#lib/types/user.ts';
import { hasAdminRole } from '#lib/server/permissions/roles.ts';
import { buildTasks, volunteerTasks, type TaskSources } from '#lib/tasks/tasks.ts';
import { missingContact, placeholderContactWhere } from '#lib/person/placeholderContact.ts';

// =====================================================================
// Les tâches de l'asso : lues en base ICI, calculées dans lib/tasks/tasks.ts.
// Une seule source pour le dashboard (et plus tard les pastilles et les bandeaux).
// =====================================================================

/** « Jean D. » : le nom d'une personne dans une tâche */
export function shortName(firstName?: unknown, lastName?: unknown, fallback = 'Sans nom') {
	const first = typeof firstName === 'string' ? firstName.trim() : '';
	const last = typeof lastName === 'string' ? lastName.trim() : '';
	if (!first && !last) return fallback;
	return last ? `${first} ${last.charAt(0).toUpperCase()}.`.trim() : first;
}

const catName = (cat: { name: string | null; catNumber: string | null }) =>
	cat.name ?? cat.catNumber ?? 'un chat sans nom';

/** Tout ce qu'il faut pour calculer les tâches : des requêtes ciblées, en parallèle */
async function loadTaskSources(): Promise<TaskSources> {
	const [sos, adoptions, forms, cats, invitations, volunteers, hosts, hostsToComplete] =
		await Promise.all([
			prisma.sos.findMany({
				where: { status: { in: ['PENDING', 'NEW', 'IN_PROGRESS'] } },
				select: {
					id: true,
					reportedAt: true,
					updatedAt: true,
					status: true,
					handledById: true,
					helpers: { select: { volunteerId: true } },
					city: true,
					danger: true,
					_count: { select: { cats: true } }
				}
			}),
			prisma.adoption.findMany({
				where: { status: 'TRIAL' },
				select: {
					catId: true,
					trialEndsAt: true,
					cat: {
						select: {
							name: true,
							catNumber: true,
							volunteers: { select: { volunteerId: true } }
						}
					}
				}
			}),
			prisma.form.findMany({
				where: {
					status: 'PENDING',
					type: { in: ['ADOPTION_SPECIFIC', 'ADOPTION_FLEXIBLE', 'HOST', 'VOLUNTEER'] }
				},
				select: {
					id: true,
					type: true,
					createdAt: true,
					assignedToId: true,
					email: true,
					data: true,
					assignees: { select: { volunteerId: true } },
					cat: {
						select: {
							name: true,
							catNumber: true,
							volunteers: { select: { volunteerId: true } }
						}
					}
				}
			}),
			prisma.cat.findMany({
				where: { status: { in: [...IN_CARE_STATUSES] } },
				select: {
					id: true,
					name: true,
					catNumber: true,
					status: true,
					createdAt: true,
					isVisible: true,
					publishedAt: true,
					birthDate: true,
					sex: true,
					color: true,
					hairLength: true,
					origin: true,
					description: true,
					vaccinate: true,
					isSterilize: true,
					isAlreadySterilized: true,
					isIdentify: true,
					isDeworming: true,
					isFivTest: true,
					publicationRequestedAt: true,
					publicationRefusalNote: true,
					chipId: true,
					tattooId: true,
					volunteers: { select: { volunteerId: true } },
					// Les placements en cours (proposés, en transfert, en place, en pause)
					placements: {
						where: { status: { in: ['PROPOSED', 'TRANSFER', 'ACTIVE', 'PAUSED'] } },
						select: {
							type: true,
							status: true,
							createdAt: true,
							// L'acceptation d'une FA : le passage en transfert (C9)
							updatedAt: true,
							pauseEnd: true,
							host: { select: { profil: { select: { firstName: true, lastName: true } } } },
							// Le relais qui couvrait la pause : terminé ?
							relays: { select: { status: true } }
						}
					},
					// Le dernier vaccin (sa date de rappel : V1) et le dernier bilan senior (V5) :
					// le plus récent de chaque type
					cares: {
						where: { type: { in: ['VACCINE', 'SENIOR_CHECKUP'] } },
						orderBy: { date: 'desc' },
						distinct: ['type'],
						select: { type: true, date: true, nextDueDate: true }
					},
					_count: {
						select: { forms: { where: { status: { in: OPEN_FORM_STATUSES } } }, media: true }
					}
				}
			}),
			prisma.invitation.findMany({
				select: { id: true, kind: true, email: true, data: true, expiresAt: true }
			}),
			prisma.volunteer.findMany({
				select: { id: true, profil: { select: { firstName: true, lastName: true } } }
			}),
			// Les FA actives qui se sont déclarées indisponibles (tâche F5)
			prisma.host.findMany({
				where: { actif: 'ACTIVE', isAvailable: false, unavailableSince: { not: null } },
				select: {
					id: true,
					unavailableSince: true,
					profil: { select: { firstName: true, lastName: true } }
				}
			}),
			// Les FA reprises des Sheets sans téléphone ou sans email (tâche F6), sauf celles arrêtées
			prisma.host.findMany({
				where: { actif: { not: 'STOP' }, profil: placeholderContactWhere },
				select: {
					id: true,
					profil: { select: { firstName: true, lastName: true, phone: true, email: true } }
				}
			})
		]);

	return {
		sos: sos.map(({ _count, helpers, ...row }) => ({
			...row,
			helperIds: helpers.map((helper) => helper.volunteerId),
			catCount: _count.cats
		})),
		adoptions: adoptions.map((adoption) => ({
			catId: adoption.catId,
			catName: catName(adoption.cat),
			trialEndsAt: adoption.trialEndsAt,
			volunteerIds: adoption.cat.volunteers.map((cv) => cv.volunteerId)
		})),
		forms: forms.map((form) => {
			const data = (form.data ?? {}) as Record<string, unknown>;
			return {
				id: form.id,
				type: form.type,
				createdAt: form.createdAt,
				assignedToId: form.assignedToId,
				personName: shortName(data.firstName, data.lastName, form.email),
				catName: form.cat ? catName(form.cat) : null,
				catVolunteerIds: form.cat?.volunteers.map((cv) => cv.volunteerId) ?? [],
				assigneeIds: form.assignees.map((assignee) => assignee.volunteerId)
			};
		}),
		cats: cats.map((cat) => ({
			id: cat.id,
			name: catName(cat),
			status: cat.status,
			createdAt: cat.createdAt,
			isVisible: cat.isVisible,
			publishedAt: cat.publishedAt,
			realName: cat.name,
			hasPhoto: cat._count.media > 0,
			birthDate: cat.birthDate,
			sex: cat.sex,
			color: cat.color,
			hairLength: cat.hairLength,
			origin: cat.origin,
			description: cat.description,
			vaccinate: cat.vaccinate,
			isSterilized: cat.isSterilize || cat.isAlreadySterilized,
			// Identifié : la case, ou un numéro de puce / tatouage saisi
			isIdentified: cat.isIdentify || !!cat.chipId || !!cat.tattooId,
			vaccineDueAt: cat.cares.find((care) => care.type === 'VACCINE')?.nextDueDate ?? null,
			lastSeniorCheckup: cat.cares.find((care) => care.type === 'SENIOR_CHECKUP')?.date ?? null,
			isDewormed: cat.isDeworming,
			isFivTested: cat.isFivTest,
			publicationRequestedAt: cat.publicationRequestedAt,
			publicationRefusalNote: cat.publicationRefusalNote,
			volunteerIds: cat.volunteers.map((cv) => cv.volunteerId),
			// Dans une FA : en place, en pause, ou en transfert (le chat part chez elle)
			hasHome: cat.placements.some((p) => p.status !== 'PROPOSED'),
			openProposals: cat.placements.filter((p) => p.status === 'PROPOSED').map((p) => p.createdAt),
			pausedPlacements: cat.placements
				.filter((p) => p.status === 'PAUSED')
				.map((p) => ({
					hostName: shortName(p.host.profil.firstName, p.host.profil.lastName),
					pauseEnd: p.pauseEnd,
					relayEnded:
						p.relays.length > 0 &&
						p.relays.every((r) => r.status === 'ENDED' || r.status === 'REFUSED')
				})),
			transfers: cat.placements
				.filter((p) => p.status === 'TRANSFER')
				.map((p) => ({
					hostName: shortName(p.host.profil.firstName, p.host.profil.lastName),
					since: p.updatedAt
				})),
			pendingRequests: cat._count.forms
		})),
		invitations: invitations.map((invitation) => {
			const data = (invitation.data ?? {}) as Record<string, unknown>;
			return {
				id: invitation.id,
				kind: invitation.kind,
				name: shortName(data.firstName, data.lastName, invitation.email),
				expiresAt: invitation.expiresAt
			};
		}),
		volunteers: volunteers.map((v) => ({
			id: v.id,
			name: `${v.profil.firstName} ${v.profil.lastName}`
		})),
		hosts: hosts.map((host) => ({
			id: host.id,
			name: shortName(host.profil.firstName, host.profil.lastName),
			unavailableSince: host.unavailableSince!
		})),
		hostsToComplete: hostsToComplete.map((host) => ({
			id: host.id,
			name: shortName(host.profil.firstName, host.profil.lastName),
			missing: missingContact(host.profil)
		}))
	};
}

/** Toutes les tâches de l'asso, maintenant */
export async function allTasks() {
	return buildTasks(await loadTaskSources(), new Date());
}

/**
 * Les tâches envoyées au navigateur.
 * Une bénévole : seulement les siennes (et celles de l'asso).
 * L'admin : toutes ; la page les range en vues « Admin » et « Bénévole ».
 */
export async function tasksFor(user: AppUser) {
	const tasks = await allTasks();
	return hasAdminRole(user) ? tasks : volunteerTasks(tasks, user);
}

// =====================================================================
// « Plus tard » : les tâches mises de côté (par personne)
// =====================================================================

const toSnoozeView = (row: {
	taskId: string;
	until: Date;
	note: string | null;
	urgency: string;
}): TaskSnoozeView => ({
	taskId: row.taskId,
	until: row.until,
	note: row.note,
	urgency: (['URGENT', 'WEEK', 'WATCH'].includes(row.urgency)
		? row.urgency
		: 'WATCH') as TaskUrgency
});

/** Ce qu'une personne a mis de côté, et pas encore revenu */
export async function snoozesOf(volunteerId: string) {
	const rows = await prisma.taskSnooze.findMany({
		where: { volunteerId, until: { gt: new Date() } },
		select: { taskId: true, until: true, note: true, urgency: true }
	});
	return rows.map(toSnoozeView);
}

/** Ce que chaque bénévole a mis de côté (page Bénévoles : son panneau, ses compteurs) */
export async function snoozesByVolunteer() {
	const rows = await prisma.taskSnooze.findMany({
		where: { until: { gt: new Date() } },
		select: { volunteerId: true, taskId: true, until: true, note: true, urgency: true }
	});
	const byVolunteer: Record<string, TaskSnoozeView[]> = {};
	for (const row of rows) (byVolunteer[row.volunteerId] ??= []).push(toSnoozeView(row));
	return byVolunteer;
}

/** Le jour choisi, à minuit (heure de Paris) : la tâche revient ce matin-là */
function startOfDay(day: string) {
	return new Date(`${day}T00:00:00+01:00`);
}

/** Mettre une tâche de côté, pour soi (au plus 3 mois) */
export async function snoozeTaskAction({ request, locals }: RequestEvent) {
	const user = locals.user;
	if (!user) return fail(401, { success: false, error: 'Non connecté' });

	const parsed = snoozeTaskSchema.safeParse(Object.fromEntries(await request.formData()));
	if (!parsed.success) {
		return fail(400, {
			success: false,
			error: parsed.error.issues[0]?.message ?? 'Erreur de validation'
		});
	}
	const { taskId, urgency, quick, until, note } = parsed.data;

	const date = startOfDay((quick ?? until)!);
	const now = new Date();
	const max = new Date(now.getTime() + MAX_SNOOZE_DAYS * 24 * 60 * 60 * 1000);
	if (date <= now) return fail(400, { success: false, error: 'Choisissez une date à venir' });
	if (date > max) return fail(400, { success: false, error: 'Au plus 3 mois' });

	await prisma.taskSnooze.upsert({
		where: { volunteerId_taskId: { volunteerId: user.id, taskId } },
		create: { volunteerId: user.id, taskId, until: date, note: note ?? null, urgency },
		update: { until: date, note: note ?? null, urgency }
	});
	return { success: true, taskId, until: date };
}

/** La reprendre tout de suite (ou annuler la mise de côté) */
export async function resumeTaskAction({ request, locals }: RequestEvent) {
	const user = locals.user;
	if (!user) return fail(401, { success: false, error: 'Non connecté' });

	const parsed = resumeTaskSchema.safeParse(Object.fromEntries(await request.formData()));
	if (!parsed.success) return fail(400, { success: false, error: 'Tâche invalide' });

	await prisma.taskSnooze.deleteMany({
		where: { volunteerId: user.id, taskId: parsed.data.taskId }
	});
	return { success: true };
}
