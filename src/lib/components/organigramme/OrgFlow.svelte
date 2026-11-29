<script lang="ts">
	import { tick } from 'svelte';
	import {
		Inbox,
		Route,
		HandHeart,
		ArrowRight,
		ExternalLink,
		Circle,
		SquareCheck,
		Pencil,
		Plus
	} from '@lucide/svelte';
	import OrgMoveButtons from './OrgMoveButtons.svelte';
	import { Button } from '#lib/components/ui/button/index.ts';
	import {
		stepBands,
		type Organigramme,
		type OrgDuty,
		type OrgPerson
	} from '#lib/organigramme/build.ts';
	import { ORG_DUTY_SECTION, poleColor } from '#lib/constants/organigramme.ts';
	import { orgIcon } from '#lib/constants/orgIcons.ts';
	import { buttonVariants } from '#lib/components/ui/button/index.ts';
	import OrgAvatar from './OrgAvatar.svelte';
	import OrgItemPill from './OrgItemPill.svelte';

	// La vue Fonctionnement : par où arrivent les demandes, le parcours d'un chat (étapes
	// regroupées en bandes par pôle, cliquables) et les activités en soutien. Les personnes
	// viennent des fiches bénévoles : quand quelqu'un change, la vue suit toute seule.
	interface Props {
		duties: Organigramme['duties'];
		onPick: (person: OrgPerson) => void;
		/** Mode modification (admin) : crayons, flèches, « Ajouter » */
		editing?: boolean;
		onEdit?: (section: Section, duty: OrgDuty | null) => void;
	}

	type Section = 'ENTRY' | 'STEP' | 'SUPPORT';
	let { duties, onPick, editing = false, onEdit }: Props = $props();

	let selectedId = $state<string | null>(null);
	const steps = $derived(duties.STEP);
	const bands = $derived(stepBands(steps));
	const selected = $derived(steps.find((s) => s.id === selectedId) ?? steps[0] ?? null);
	let stepsEl = $state<HTMLElement>();

	/** « → Étape 1 » : choisit l'étape et fait défiler jusqu'au parcours */
	async function goToStep(id: string) {
		selectedId = id;
		await tick();
		stepsEl?.scrollIntoView({ behavior: 'smooth', block: 'start' });
	}

	/** Les prénoms des personnes de l'étape */
	const names = (duty: OrgDuty) => duty.people.map((p) => p.firstName).join(', ');
	const isExternal = (link: string) => /^https?:\/\//.test(link);
</script>

{#snippet people(list: OrgPerson[], color: string | null)}
	{#if list.length}
		<div class="flex -space-x-1.5">
			{#each list as person (person.id)}
				<OrgAvatar {person} {color} size="sm" {onPick} />
			{/each}
		</div>
	{/if}
{/snippet}

{#snippet heading(section: Section, id: string, Icon: typeof Inbox)}
	<div class="flex flex-wrap items-center justify-between gap-2">
		<h2 {id} class="flex items-center gap-2 font-semibold">
			<Icon class="size-4 text-muted-foreground" />
			{ORG_DUTY_SECTION[section].label}
		</h2>
		{#if editing}
			<Button variant="outline" size="sm" onclick={() => onEdit?.(section, null)}>
				<Plus class="size-4" /> Ajouter
			</Button>
		{/if}
	</div>
{/snippet}

{#snippet tools(section: Section, duty: OrgDuty, index: number, count: number)}
	{#if editing}
		<div class="flex items-center justify-between gap-2">
			<OrgMoveButtons
				action="?/moveDuty"
				id={duty.id}
				label={duty.title}
				first={index === 0}
				last={index === count - 1}
			/>
			<button
				type="button"
				onclick={() => onEdit?.(section, duty)}
				class="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium hover:bg-black/5"
			>
				<Pencil class="size-3.5" /> Modifier
			</button>
		</div>
	{/if}
{/snippet}

{#snippet badge(duty: OrgDuty, size: string)}
	{@const c = poleColor(duty.pole?.color)}
	{@const Icon = orgIcon(duty.icon) ?? Circle}
	<span
		aria-hidden="true"
		class="inline-flex shrink-0 items-center justify-center rounded-full {size} {c.dot}"
	>
		<Icon class="size-4" />
	</span>
{/snippet}

{#snippet link(href: string | null)}
	{#if href}
		<!-- eslint-disable svelte/no-navigation-without-resolve -->
		{#if isExternal(href)}
			<a
				{href}
				target="_blank"
				rel="noopener"
				class={buttonVariants({ variant: 'outline', size: 'sm' })}
			>
				Ouvrir <ExternalLink class="size-3.5" />
			</a>
		{:else}
			<a {href} class={buttonVariants({ variant: 'outline', size: 'sm' })}>
				Dans l'outil <ArrowRight class="size-3.5" />
			</a>
		{/if}
		<!-- eslint-enable svelte/no-navigation-without-resolve -->
	{/if}
{/snippet}

{#snippet detail(step: OrgDuty)}
	{@const c = poleColor(step.pole?.color)}
	<div class="flex flex-col gap-3 rounded-2xl border border-border/70 bg-card p-4 shadow-sm">
		{@render tools(
			'STEP',
			step,
			steps.findIndex((s) => s.id === step.id),
			steps.length
		)}
		<div class="flex flex-wrap items-start justify-between gap-2">
			<div class="flex items-center gap-3">
				{@render badge(step, 'size-9')}
				<div>
					<p class="font-semibold">{step.title}</p>
					<p class="text-xs text-muted-foreground">
						{[step.pole?.name, step.actor].filter(Boolean).join(' · ')}
					</p>
				</div>
			</div>
			{@render link(step.link)}
		</div>
		{#if step.detail}<p class="text-sm">{step.detail}</p>{/if}
		{#if step.items.length}
			<div>
				<p class="mb-1.5 text-sm font-medium">À faire dans l'outil</p>
				<ul class="flex flex-col gap-1.5">
					{#each step.items as item (item)}
						<li class="flex items-start gap-2 text-sm">
							<SquareCheck class="mt-0.5 size-4 shrink-0 {c.text}" />
							{item}
						</li>
					{/each}
				</ul>
			</div>
		{/if}
		{#if step.people.length}
			<ul class="flex flex-wrap gap-2">
				{#each step.people as person (person.id)}
					<li>
						<button
							type="button"
							onclick={() => onPick(person)}
							class="flex items-center gap-2 rounded-full border border-border/70 bg-card py-1 pr-3 pl-1 text-sm hover:bg-muted"
						>
							<span
								aria-hidden="true"
								class="inline-flex size-7 items-center justify-center rounded-full text-[11px] font-semibold {c.dot}"
								>{person.initials}</span
							>
							{person.name}
						</button>
					</li>
				{/each}
			</ul>
		{:else if step.note}
			<p class="text-sm text-muted-foreground">{step.note}</p>
		{/if}
	</div>
{/snippet}

<div class="flex flex-col gap-8">
	<!-- Une demande arrive -->
	{#if duties.ENTRY.length || editing}
		<section aria-labelledby="flow-entry">
			{@render heading('ENTRY', 'flow-entry', Inbox)}
			<p class="mb-3 text-sm text-muted-foreground">{ORG_DUTY_SECTION.ENTRY.hint}</p>
			<ul class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
				{#each duties.ENTRY as duty, i (duty.id)}
					{@const c = poleColor(duty.pole?.color)}
					<li class="flex flex-col gap-2 rounded-2xl border border-border/70 bg-card p-3 shadow-xs">
						{@render tools('ENTRY', duty, i, duties.ENTRY.length)}
						<div class="flex items-center gap-2.5">
							{@render badge(duty, 'size-8')}
							<p class="leading-tight font-medium">{duty.title}</p>
						</div>
						{#if duty.detail}<p class="text-xs text-muted-foreground">{duty.detail}</p>{/if}
						<p class="mt-auto flex items-center gap-1 pt-1 text-sm">
							<ArrowRight class="size-3.5 shrink-0 text-muted-foreground" />
							<span class="truncate">{duty.note ?? duty.pole?.name ?? ''}</span>
						</p>
						{#if duty.targetStepNumber || duty.people.length}
							<div class="flex items-center justify-between gap-2">
								{#if duty.targetStepNumber && duty.targetStepId}
									{@const target = duty.targetStepId}
									<button
										type="button"
										onclick={() => goToStep(target)}
										class="rounded-full px-2.5 py-0.5 text-xs font-medium hover:brightness-95 {c.dot}"
									>
										→ Étape {duty.targetStepNumber}
									</button>
								{:else}
									<span></span>
								{/if}
								{@render people(duty.people, duty.pole?.color ?? null)}
							</div>
						{/if}
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	<!-- Le parcours d'un chat : une bande par pôle -->
	{#if steps.length || editing}
		<section aria-labelledby="flow-steps" bind:this={stepsEl} class="scroll-mt-4">
			{@render heading('STEP', 'flow-steps', Route)}
			<p class="mb-4 text-sm text-muted-foreground">{ORG_DUTY_SECTION.STEP.hint}</p>
			<!-- Les blocs passent à la ligne quand la place manque : chacun réserve ~13rem par étape
			     et grandit selon son nombre d'étapes -->
			<div class="flex flex-col gap-2 lg:flex-row lg:flex-wrap">
				{#each bands as band, b (b)}
					{@const c = poleColor(band.pole?.color)}
					<div
						class="flex min-w-0 flex-col gap-3 rounded-2xl border px-3 pt-2.5 pb-4 lg:[flex:var(--n)_1_calc(var(--n)*13rem)] {c.col}"
						style:--n={band.steps.length}
					>
						<div class="flex items-center justify-between gap-2 {c.text}">
							<p class="text-xs font-semibold">{band.pole?.name ?? 'Sans pôle'}</p>
							{#if editing}
								<OrgMoveButtons
									action="?/moveBand"
									id={band.steps[0].id}
									label="le bloc {band.pole?.name ?? 'sans pôle'}"
									first={b === 0}
									last={b === bands.length - 1}
								/>
							{/if}
						</div>
						<ol class="flex flex-col gap-4 lg:flex-row lg:gap-0">
							{#each band.steps as step, i (step.id)}
								{@const active = selected?.id === step.id}
								{@const Icon = orgIcon(step.icon) ?? Circle}
								<li
									class="relative lg:flex-1 {i < band.steps.length - 1
										? `after:absolute after:top-14 after:-bottom-4 after:left-7 after:w-0.5 lg:after:top-7 lg:after:right-[calc(-50%+2.25rem)] lg:after:bottom-auto lg:after:left-[calc(50%+2.25rem)] lg:after:h-0.5 lg:after:w-auto ${c.connector}`
										: ''}"
								>
									<button
										type="button"
										aria-pressed={active}
										onclick={() => (selectedId = step.id)}
										class="group flex w-full items-start gap-3 text-left lg:flex-col lg:items-center lg:text-center"
									>
										<span
											class="relative inline-flex size-14 shrink-0 items-center justify-center rounded-full ring-2 transition group-hover:scale-105 {c.dot} {active
												? 'outline-2 outline-offset-2 outline-primary'
												: ''}"
										>
											<Icon class="size-6" />
											<span
												class="absolute -top-1 -right-1 inline-flex size-5 items-center justify-center rounded-full border border-border/70 bg-card text-[11px] font-bold text-foreground"
												>{step.number}</span
											>
										</span>
										<span class="min-w-0 pt-2 lg:pt-0">
											<span class="block leading-tight font-medium {active ? 'text-primary' : ''}"
												>{step.title}</span
											>
											{#if step.actor}
												<span
													class="mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-medium {c.pill}"
													>{step.actor}</span
												>
											{/if}
											{#if step.people.length}
												<!-- Les personnes en petites pastilles (pas des boutons : on est déjà dans le
												     bouton de l'étape ; leur fiche s'ouvre depuis le détail) -->
												<span
													class="mt-1.5 flex justify-start -space-x-1.5 lg:justify-center"
													title={names(step)}
												>
													{#each step.people as person (person.id)}
														<span
															class="inline-flex size-6 items-center justify-center rounded-full text-[10px] font-semibold ring-[1.5px] {c.dot}"
															>{person.initials}</span
														>
													{/each}
													<span class="sr-only">{names(step)}</span>
												</span>
											{/if}
										</span>
									</button>
									<!-- Téléphone : le détail s'ouvre sous l'étape choisie -->
									{#if active}
										<div class="mt-3 lg:hidden">{@render detail(step)}</div>
									{/if}
								</li>
							{/each}
						</ol>
					</div>
				{/each}
			</div>
			{#if selected}
				<div class="mt-4 hidden lg:block">{@render detail(selected)}</div>
			{/if}
		</section>
	{/if}

	<!-- En soutien -->
	{#if duties.SUPPORT.length || editing}
		<section aria-labelledby="flow-support">
			{@render heading('SUPPORT', 'flow-support', HandHeart)}
			<p class="mb-3 text-sm text-muted-foreground">{ORG_DUTY_SECTION.SUPPORT.hint}</p>
			<ul class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
				{#each duties.SUPPORT as duty, i (duty.id)}
					{@const c = poleColor(duty.pole?.color)}
					{@const Icon = orgIcon(duty.icon) ?? Circle}
					<li class="flex flex-col gap-2 rounded-2xl border p-3 {c.tile}">
						{@render tools('SUPPORT', duty, i, duties.SUPPORT.length)}
						<div class="flex items-center gap-2.5">
							<span
								aria-hidden="true"
								class="inline-flex size-8 shrink-0 items-center justify-center rounded-full {c.head}"
							>
								<Icon class="size-4" />
							</span>
							<p class="text-base leading-tight font-semibold">{duty.title}</p>
						</div>
						{#if duty.detail}<p class="text-xs opacity-80">{duty.detail}</p>{/if}
						{#if duty.items.length}
							<ul class="flex flex-wrap gap-2">
								{#each duty.items as item (item)}
									<li><OrgItemPill name={item} tone={c} /></li>
								{/each}
							</ul>
						{/if}
						<div class="mt-auto flex items-center justify-between gap-2">
							<span class="truncate text-xs opacity-80">{duty.note ?? duty.pole?.name ?? ''}</span>
							{@render people(duty.people, duty.pole?.color ?? null)}
						</div>
					</li>
				{/each}
			</ul>
		</section>
	{/if}
</div>
