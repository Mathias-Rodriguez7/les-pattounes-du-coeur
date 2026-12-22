<script lang="ts">
	import { page } from '$app/state';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { TASK_URGENCY, TASK_URGENCY_ORDER, type TaskRule } from '#lib/constants/tasks.ts';
	import { canPublishCats } from '#lib/permissions/publication.ts';
	import { publicationShown } from '#lib/cats/publicationChecklist.ts';
	import { focusSection, taskSection } from '#lib/tasks/catTaskMode.ts';
	import type { Task } from '#lib/tasks/tasks.ts';
	import type { CatFull } from '#lib/types/cat.ts';
	import { SECTION_SCROLL_MARGIN } from '#lib/components/layout/SectionNav.svelte';
	import CatPublicationBanner from './CatPublicationBanner.svelte';

	// En tête de la fiche d'un chat, un seul bloc (test UX, maquette C) :
	// - « À faire pour Patapouf » : ses tâches, chacune avec un bouton qui descend à la bonne rubrique ;
	// - « Pour le proposer à l'adoption » : la liste de contrôle et le bouton (CatPublicationBanner).
	// Rien à faire et rien à proposer : le bloc disparaît.
	interface Props {
		cat: CatFull;
		/** Les tâches de la personne sur les chats (la page les charge) : on garde celles de ce chat */
		tasks: Task[];
		/** Peut proposer le chat : admin, ou sa bénévole */
		canManage: boolean;
	}

	let { cat, tasks, canManage }: Props = $props();

	// « Proposer à l'adoption » (C5) et « Publication à valider » (C7) : c'est la 2e partie du bloc
	const IN_PUBLICATION: TaskRule[] = ['C5', 'C7'];

	const catTasks = $derived(
		tasks
			.filter((t) => t.link.kind === 'cat' && t.link.id === cat.id)
			.filter((t) => !IN_PUBLICATION.includes(t.rule))
			.sort((a, b) => TASK_URGENCY_ORDER.indexOf(a.urgency) - TASK_URGENCY_ORDER.indexOf(b.urgency))
	);
	const withPublication = $derived(
		publicationShown(cat, canManage, canPublishCats(page.data.user?.role))
	);
</script>

{#if catTasks.length || withPublication}
	<!-- id cat-publication : les tâches « Proposer » / « Valider la publication » descendent ici -->
	<div
		id="cat-publication"
		class="divide-y divide-border rounded-xl border border-border {SECTION_SCROLL_MARGIN}"
	>
		{#if catTasks.length}
			<section class="rounded-t-xl bg-primary/5 px-4 py-3 last:rounded-b-xl" aria-label="À faire">
				<div class="flex items-center gap-2">
					<p class="flex-1 text-base font-bold">À faire pour {cat.name}</p>
					<span class="text-xs text-muted-foreground">
						{catTasks.length}
						{catTasks.length > 1 ? 'tâches' : 'tâche'}
					</span>
				</div>
				<ul class="mt-1">
					{#each catTasks as task (task.id)}
						<li class="flex items-center gap-3 border-t border-border py-2.5 first:border-t-0">
							<span
								class="size-2 shrink-0 rounded-full {TASK_URGENCY[task.urgency].dot}"
								title={TASK_URGENCY[task.urgency].label}
								aria-hidden="true"
							></span>
							<div class="min-w-0 flex-1">
								<p class="font-semibold">{task.title}</p>
								<p class="text-xs text-muted-foreground">
									<span class="sr-only">{TASK_URGENCY[task.urgency].label} :</span>
									{task.detail}
								</p>
							</div>
							{#if taskSection(task.rule)}
								<Button
									size="sm"
									variant="outline"
									class="shrink-0 rounded-full"
									onclick={() => focusSection(taskSection(task.rule))}
								>
									{task.action}
								</Button>
							{/if}
						</li>
					{/each}
				</ul>
			</section>
		{/if}

		{#if withPublication}
			<CatPublicationBanner {cat} {canManage} />
		{/if}
	</div>
{/if}
