import { IN_CARE_STATUSES } from '#lib/constants/cat.ts';
import prisma from '#lib/server/prisma.ts';
import { tasksFor, snoozesOf, shortName } from '#lib/server/tasks.ts';
import { TASK_DELAYS } from '#lib/constants/tasks.ts';
import { adminTasks, volunteerTasks, type Task, type TaskLink } from '#lib/tasks/tasks.ts';
import { applySnoozes } from '#lib/tasks/snooze.ts';
import { sortTasks } from '#lib/tasks/board.ts';
import { hasAdminRole } from '#lib/server/permissions/roles.ts';

// Les tâches des vues d'ensemble « À faire » (Chats, FA, Bénévoles, Formulaires)

type User = Parameters<typeof tasksFor>[0];

/**
 * Ses tâches (sans celles mises de côté), filtrées pour une page, les plus urgentes d'abord.
 * L'admin reçoit TOUTES les tâches : on garde les siennes (admin + bénévole), comme le dashboard.
 */
export async function pageTasks(
	user: User,
	keep: (task: Task) => boolean,
	limit = 50
): Promise<Task[]> {
	const [tasks, snoozes] = await Promise.all([tasksFor(user), snoozesOf(user.id)]);
	const mine = hasAdminRole(user)
		? [...adminTasks(tasks, user.id), ...volunteerTasks(tasks, user)]
		: tasks;
	const { active } = applySnoozes(mine, snoozes, new Date());
	// Une même tâche peut arriver deux fois (côté admin ET côté bénévole) : une seule par élément
	const unique = [
		...new Map(active.filter(keep).map((task) => [`${task.rule}-${task.link.id}`, task])).values()
	];
	return sortTasks(unique).slice(0, limit);
}

/** Les tâches qui mènent à ces sortes de fiches */
export const linksTo =
	(...kinds: TaskLink['kind'][]) =>
	(task: Task) =>
		kinds.includes(task.link.kind);

// ---------------------------------------------------------------------
// Page FA : les propositions en cours (regroupées par chat) et les FA en pause depuis longtemps
// ---------------------------------------------------------------------

const DAY = 24 * 60 * 60 * 1000;
/** Une FA en pause depuis plus longtemps, sans date de fin : à recontacter */
const LONG_PAUSE = 90 * DAY;

export async function hostOverview() {
	const now = new Date();
	const [proposals, pauses] = await Promise.all([
		// Les propositions en cours d'un chat qui cherche encore une famille
		prisma.placement.findMany({
			where: {
				status: 'PROPOSED',
				cat: { status: { in: [...IN_CARE_STATUSES] } }
			},
			select: {
				createdAt: true,
				host: {
					select: { id: true, profil: { select: { firstName: true, lastName: true } } }
				},
				cat: {
					select: {
						id: true,
						name: true,
						catNumber: true,
						media: {
							where: { file: { type: 'IMAGE' } },
							select: { file: { select: { storageKey: true } } },
							orderBy: { isPrimary: 'desc' },
							take: 1
						}
					}
				}
			},
			orderBy: { createdAt: 'asc' }
		}),
		// En pause depuis plus de 3 mois, sans date de fin (une pause sans date de début : ignorée)
		prisma.host.findMany({
			where: {
				actif: 'BREAK',
				breakEnd: null,
				breakStart: { lt: new Date(now.getTime() - LONG_PAUSE) }
			},
			select: {
				id: true,
				breakStart: true,
				profil: { select: { firstName: true, lastName: true } }
			},
			orderBy: { breakStart: 'asc' }
		})
	]);

	// Un bloc par chat (le plus ancien d'abord), avec les FA contactées
	const byCat = new Map<
		string,
		{
			cat: { id: string; name: string | null; catNumber: string | null; photoKey: string | null };
			hosts: { id: string; name: string; since: Date; late: boolean }[];
		}
	>();
	for (const proposal of proposals) {
		const { cat, host } = proposal;
		let group = byCat.get(cat.id);
		if (!group) {
			group = {
				cat: {
					id: cat.id,
					name: cat.name,
					catNumber: cat.catNumber,
					photoKey: cat.media[0]?.file.storageKey ?? null
				},
				hosts: []
			};
			byCat.set(cat.id, group);
		}
		group.hosts.push({
			id: host.id,
			name: shortName(host.profil.firstName, host.profil.lastName),
			since: proposal.createdAt,
			// Sans réponse depuis le délai de relance (tâche C2)
			late: now.getTime() - proposal.createdAt.getTime() >= TASK_DELAYS.proposalNoAnswer
		});
	}

	return {
		proposals: [...byCat.values()],
		pauses: pauses.map((host) => ({
			id: host.id,
			name: shortName(host.profil.firstName, host.profil.lastName),
			since: host.breakStart as Date
		}))
	};
}

/** Les bénévoles en pause depuis plus de 3 mois, sans date de fin : à recontacter */
export async function longVolunteerPauses() {
	const volunteers = await prisma.volunteer.findMany({
		where: {
			actif: 'BREAK',
			breakEnd: null,
			breakStart: { lt: new Date(Date.now() - LONG_PAUSE) }
		},
		select: { id: true, breakStart: true, profil: { select: { firstName: true, lastName: true } } },
		orderBy: { breakStart: 'asc' }
	});
	return volunteers.map((volunteer) => ({
		id: volunteer.id,
		name: shortName(volunteer.profil.firstName, volunteer.profil.lastName),
		since: volunteer.breakStart as Date
	}));
}
