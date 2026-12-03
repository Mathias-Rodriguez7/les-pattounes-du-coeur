<script lang="ts">
	import { Button } from '#lib/components/ui/button/index.js';
	import { Plus } from '@lucide/svelte';
	import type { Task } from '#lib/tasks/tasks.ts';
	import TaskOverview, { type OverviewItem } from '#lib/components/tasks/TaskOverview.svelte';
	import { publicMediaUrl } from '#lib/media/urls.ts';

	// La page Chats, quand aucun chat n'est choisi : ses tâches sur des chats (la vue d'ensemble
	// commune aux pages du dashboard), avec la photo et le numéro de chaque chat.
	// (Rien ne se valide d'ici : une publication passe toujours par la relecture de la fiche.)

	interface TaskCat {
		id: string;
		name: string | null;
		catNumber: string | null;
		media: { file: { storageKey: string } }[];
	}

	interface Props {
		tasks: Task[];
		/** Les chats de la page : pour la photo, le nom et le numéro de chaque tâche */
		cats: TaskCat[];
		/** Ouvre la fiche du chat de cette tâche, sur la bonne rubrique */
		onOpen: (task: Task) => void;
		onCreate: () => void;
	}

	let { tasks, cats, onOpen, onCreate }: Props = $props();

	const catsById = $derived(new Map(cats.map((cat) => [cat.id, cat])));

	// Les deux tâches les plus importantes sur un chat passent en tête : lui trouver une FA (C1),
	// puis les rappels de vaccin (V1). Le reste garde son ordre (la plus urgente d'abord).
	const FIRST_RULES = ['C1', 'V1'];
	const rank = (task: Task) => {
		const index = FIRST_RULES.indexOf(task.rule);
		return index === -1 ? FIRST_RULES.length : index;
	};
	const ordered = $derived([...tasks].sort((a, b) => rank(a) - rank(b)));

	const items = $derived<OverviewItem[]>(
		ordered.map((task) => {
			const cat = catsById.get(task.link.id);
			return {
				task,
				name: cat?.name ?? task.short,
				sub: cat?.catNumber,
				photo: cat?.media[0] ? publicMediaUrl(cat.media[0].file.storageKey) : '/img/logo.webp'
			};
		})
	);
</script>

<TaskOverview title="À faire sur vos chats" {items} {onOpen}>
	{#snippet empty()}
		<p class="text-sm text-muted-foreground">Rien à faire sur vos chats pour le moment 🎉</p>
		<Button variant="outline" class="rounded-full" onclick={onCreate}>
			<Plus class="size-4" aria-hidden="true" /> Nouveau chat
		</Button>
	{/snippet}
</TaskOverview>
