import prisma from '#lib/server/prisma.ts';
import { tasksFor, snoozesOf } from '#lib/server/tasks.ts';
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

/** Le nom, le numéro et la photo des chats de ces tâches (pour les pages qui n'ont pas les chats) */
export async function taskCats(tasks: Task[]) {
	const ids = [...new Set(tasks.filter((t) => t.link.kind === 'cat').map((t) => t.link.id))];
	if (ids.length === 0) return {};
	const cats = await prisma.cat.findMany({
		where: { id: { in: ids } },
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
	});
	return Object.fromEntries(
		cats.map((cat) => [
			cat.id,
			{
				name: cat.name,
				catNumber: cat.catNumber,
				photoKey: cat.media[0]?.file.storageKey ?? null
			}
		])
	);
}
