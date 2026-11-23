<script module lang="ts">
	import type { Task } from '#lib/tasks/tasks.ts';

	/** Une ligne de la vue d'ensemble : la tâche, et ce qu'on montre de son chat / sa personne */
	export interface OverviewItem {
		task: Task;
		name: string;
		/** À côté du nom, en petit : le numéro du chat, « FA »… */
		sub?: string | null;
		/** La photo (un chat) ; sans photo : les initiales du nom */
		photo?: string | null;
		/** La tâche se règle sur une autre page : la flèche le montre */
		external?: boolean;
	}

	/** Un bloc à part, avant la liste (ex : les propositions en cours, regroupées par chat) */
	export interface OverviewSection {
		family: import('#lib/tasks/overview.ts').TaskFamily;
		title: string;
		/** Le nombre affiché dans sa pastille */
		count: number;
		content: import('svelte').Snippet;
	}
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Separator } from '#lib/components/ui/separator/index.js';
	import { ArrowUpRight, ChevronRight } from '@lucide/svelte';
	import { TASK_URGENCY } from '#lib/constants/tasks.ts';
	import {
		TASK_FAMILIES,
		TASK_FAMILY_ORDER,
		taskKind,
		type TaskFamily
	} from '#lib/tasks/overview.ts';

	// La vue d'ensemble « À faire » d'une page du dashboard (Chats, FA, Bénévoles, Formulaires),
	// quand aucune ligne n'est choisie. En haut, une pastille par famille pour filtrer ;
	// dessous, une liste triée par urgence : avatar, nom, ce qu'il faut faire, bord coloré.
	// Un clic ouvre la fiche (ici, ou sur la bonne page) ; la croix de la fiche ramène ici.

	interface Props {
		title: string;
		items: OverviewItem[];
		/** Des blocs à part, avant la liste ; chacun a sa pastille de filtre */
		sections?: OverviewSection[];
		/** Le titre de la liste, quand il y a des blocs avant elle */
		listTitle?: string;
		onOpen: (task: Task) => void;
		/** Rien à faire : un mot et un raccourci utile */
		empty: Snippet;
	}

	let { title, items, sections = [], listTitle, onOpen, empty }: Props = $props();

	const visibleSections = $derived(sections.filter((section) => section.count > 0));

	// Chaque ligne avec sa famille (la liste arrive triée, la plus urgente d'abord)
	const rows = $derived(
		items.map((item) => ({ ...item, kind: taskKind(item.task.rule, item.task.title) }))
	);

	// Les pastilles : seulement les familles qui ont des tâches (ou un bloc à part)
	const families = $derived(
		TASK_FAMILY_ORDER.map((family) => ({
			family,
			count:
				rows.filter((row) => row.kind.family === family).length +
				visibleSections
					.filter((section) => section.family === family)
					.reduce((sum, section) => sum + section.count, 0)
		})).filter((entry) => entry.count > 0)
	);
	const total = $derived(families.reduce((sum, entry) => sum + entry.count, 0));

	let filter = $state<TaskFamily | null>(null);
	// Le filtre choisi n'a plus de tâches (toutes faites) : retour à « Tout »
	$effect(() => {
		if (filter && !families.some((entry) => entry.family === filter)) filter = null;
	});
	const shown = $derived(filter ? rows.filter((row) => row.kind.family === filter) : rows);
	const shownSections = $derived(
		filter ? visibleSections.filter((section) => section.family === filter) : visibleSections
	);

	const initials = (name: string) =>
		name
			.split(' · ')[0]
			.split(/\s+/)
			.slice(0, 2)
			.map((word) => word[0] ?? '')
			.join('')
			.toUpperCase();
</script>

<Card.Root class="h-full gap-0 py-0">
	<Card.Header class="px-5 py-4">
		<Card.Title class="text-base font-semibold">{title}</Card.Title>
		{#if total > 0}
			<p class="text-sm text-muted-foreground">
				Le plus urgent en haut. Un clic ouvre la fiche au bon endroit.
			</p>
		{/if}
		<Separator class="mt-2" />
	</Card.Header>

	<Card.Content class="flex flex-col gap-4 px-5 pb-5">
		{#if total === 0}
			<div class="flex flex-col items-center gap-3 py-8 text-center">
				{@render empty()}
			</div>
		{:else}
			<!-- Les pastilles de filtre -->
			<div class="flex flex-wrap gap-2" role="group" aria-label="Filtrer les tâches">
				<button
					type="button"
					aria-pressed={filter === null}
					onclick={() => (filter = null)}
					class="rounded-full px-3 py-1 text-sm font-medium transition-colors {filter === null
						? 'bg-foreground text-background'
						: 'bg-muted text-muted-foreground hover:text-foreground'}"
				>
					Tout · {total}
				</button>
				{#each families as { family, count } (family)}
					{@const meta = TASK_FAMILIES[family]}
					<button
						type="button"
						aria-pressed={filter === family}
						onclick={() => (filter = filter === family ? null : family)}
						class="flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium transition-shadow {meta.pill} {filter ===
						family
							? 'ring-2 ring-current/40'
							: 'hover:ring-1 hover:ring-current/30'}"
					>
						<meta.icon class="size-3.5" />
						{meta.label} · {count}
					</button>
				{/each}
			</div>

			<!-- Les blocs à part (propositions, pauses…) -->
			{#each shownSections as section (section.family)}
				{@const meta = TASK_FAMILIES[section.family]}
				<section class="flex flex-col gap-2" aria-labelledby="overview-{section.family}">
					<h3 id="overview-{section.family}" class="flex items-center gap-2 text-sm font-semibold">
						<meta.icon class="size-4 {meta.iconClass}" />
						{section.title}
					</h3>
					{@render section.content()}
				</section>
			{/each}

			{#if shownSections.length > 0 && shown.length > 0 && listTitle}
				<h3 class="text-sm font-semibold">{listTitle}</h3>
			{/if}

			<!-- La liste : une ligne par tâche, bord coloré selon la famille -->
			<ul class="flex flex-col gap-2">
				{#each shown as row (row.task.id)}
					{@const meta = TASK_FAMILIES[row.kind.family]}
					<li>
						<button
							type="button"
							onclick={() => onOpen(row.task)}
							class="flex w-full items-center gap-3 rounded-r-xl border border-l-4 bg-card px-3 py-2.5 text-left transition-colors hover:bg-muted/60 {meta.border}"
						>
							{#if row.photo}
								<img
									src={row.photo}
									alt=""
									loading="lazy"
									class="size-10 shrink-0 rounded-full bg-muted object-cover"
								/>
							{:else}
								<span
									aria-hidden="true"
									class="flex size-10 shrink-0 items-center justify-center rounded-full text-xs font-semibold {meta.pill}"
								>
									{initials(row.name)}
								</span>
							{/if}
							<span class="min-w-0 flex-1">
								<span class="flex items-baseline gap-2">
									<span class="truncate text-sm font-semibold">{row.name}</span>
									{#if row.sub}
										<span class="shrink-0 text-xs text-muted-foreground">{row.sub}</span>
									{/if}
								</span>
								<span class="flex items-center gap-1.5 text-xs text-muted-foreground">
									<meta.icon class="size-3.5 shrink-0 {meta.iconClass}" />
									<span class="truncate">
										<span class="font-medium text-foreground/80">{row.kind.label}</span>
										· {row.task.detail}
									</span>
								</span>
							</span>
							{#if row.task.badge}
								<span
									class="shrink-0 rounded-md px-1.5 text-xs font-medium {TASK_URGENCY[
										row.task.urgency
									].color}"
								>
									{row.task.badge}
								</span>
							{/if}
							{#if row.external}
								<ArrowUpRight
									class="size-4 shrink-0 text-muted-foreground"
									aria-label="Sur une autre page"
								/>
							{:else}
								<ChevronRight class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
							{/if}
						</button>
					</li>
				{/each}
			</ul>
		{/if}
	</Card.Content>
</Card.Root>
