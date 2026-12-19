<script lang="ts">
	import { SvelteSet } from 'svelte/reactivity';
	import { resolve } from '$app/paths';
	import { Building2, Gavel, ChevronDown, Users, Pencil } from '@lucide/svelte';
	import OrgMoveButtons from './OrgMoveButtons.svelte';
	import type { Organigramme, OrgPerson, OrgPole } from '#lib/organigramme/build.ts';
	import { poleColor } from '#lib/constants/organigramme.ts';
	import { orgIcon } from '#lib/constants/orgIcons.ts';
	import OrgAvatar from './OrgAvatar.svelte';

	// L'organigramme en arbre : le bureau en haut (les décisionnaires à côté), puis une colonne
	// teintée par pôle avec sa responsable et ses groupes. Sur téléphone, les pôles s'empilent.
	interface Props {
		org: Organigramme;
		/** La recherche : les autres personnes sont estompées, les groupes concernés s'ouvrent */
		matches: (person: OrgPerson) => boolean;
		searching: boolean;
		onPick: (person: OrgPerson) => void;
		/** Mode modification (admin) : crayons, flèches, pôles vides visibles */
		editing?: boolean;
		onEditBureau?: () => void;
		onEditPole?: (pole: OrgPole) => void;
	}

	let {
		org,
		matches,
		searching,
		onPick,
		editing = false,
		onEditBureau,
		onEditPole
	}: Props = $props();

	const STACK = 6;
	const opened = new SvelteSet<string>();
	const groupKey = (poleId: string, fonction: string) => `${poleId}:${fonction}`;
	const isOpen = (key: string, people: OrgPerson[]) =>
		opened.has(key) || (searching && people.some(matches));
	function toggle(key: string) {
		if (opened.has(key)) opened.delete(key);
		else opened.add(key);
	}

	// Classes écrites en entier (Tailwind) : une colonne par pôle sur grand écran
	const COLS: Record<number, string> = {
		1: 'lg:grid-cols-1',
		2: 'lg:grid-cols-2',
		3: 'lg:grid-cols-3',
		4: 'lg:grid-cols-4',
		5: 'lg:grid-cols-5',
		6: 'lg:grid-cols-6'
	};
	// Un pôle sans personne (ex : « Adoption », qui ne sert qu'aux bandes du parcours) est caché
	// (en mode modification, on les montre pour pouvoir les remplir)
	const poles = $derived(editing ? org.poles : org.poles.filter((pole) => pole.count > 0));
	const cols = $derived(Math.min(Math.max(poles.length, 1), 6));
	// Le trait horizontal va du milieu de la 1re colonne au milieu de la dernière
	const barInset = $derived(`calc(${50 / cols}% - 1px)`);
</script>

<div class="flex flex-col items-center">
	<!-- Bureau + décisionnaires -->
	<div class="flex w-full flex-col items-center gap-4 lg:flex-row lg:justify-center lg:gap-0">
		<section
			aria-labelledby="org-bureau"
			class="w-full max-w-xl rounded-2xl border border-stone-300 bg-stone-50 p-5"
		>
			<h2 id="org-bureau" class="mb-4 flex items-center justify-center gap-2 font-semibold">
				<span class="inline-flex size-7 items-center justify-center rounded-full bg-stone-200">
					<Building2 class="size-4" />
				</span>
				Bureau
				<!-- Sans onEditBureau (une co-admin) : pas de crayon -->
				{#if editing && onEditBureau}
					<button
						type="button"
						onclick={onEditBureau}
						aria-label="Modifier le bureau"
						class="inline-flex size-7 items-center justify-center rounded-md hover:bg-stone-200"
					>
						<Pencil class="size-4" />
					</button>
				{/if}
			</h2>
			{#if org.bureau.length}
				<ul class="grid grid-cols-2 gap-4 sm:grid-cols-4">
					{#each org.bureau as person (person.id)}
						<li class="flex flex-col items-center gap-1.5 text-center">
							<OrgAvatar {person} size="lg" dimmed={searching && !matches(person)} {onPick} />
							<span class="text-sm leading-tight font-medium">{person.name}</span>
							<span class="text-xs text-muted-foreground">{person.bureauLabel}</span>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="text-center text-sm text-muted-foreground">Personne n’est encore au bureau.</p>
			{/if}
		</section>

		<div
			aria-hidden="true"
			class="hidden w-8 border-t-2 border-dashed border-violet-300 lg:block"
		></div>

		<section
			aria-labelledby="org-deciders"
			class="w-full max-w-xs rounded-2xl border border-violet-200 bg-violet-50 p-4 text-violet-900"
		>
			<h2 id="org-deciders" class="flex items-center gap-2 font-semibold">
				<span class="inline-flex size-7 items-center justify-center rounded-full bg-violet-100">
					<Gavel class="size-4" />
				</span>
				Décisionnaires
			</h2>
			<p class="mt-1 mb-3 text-xs text-violet-700">
				Elles valident les prises en charge (SOS « À valider »)
			</p>
			{#if editing}
				<p class="mb-3 rounded-lg bg-violet-100 px-2.5 py-1.5 text-xs text-violet-800">
					Ce sont les admins : changez le rôle depuis la page
					<a href={resolve('dashboard/benevole')} class="font-semibold underline">Bénévoles</a>.
				</p>
			{/if}
			<ul class="flex flex-wrap gap-2">
				{#each org.deciders as person (person.id)}
					<li>
						<OrgAvatar
							{person}
							color="violet"
							size="md"
							dimmed={searching && !matches(person)}
							{onPick}
						/>
					</li>
				{/each}
			</ul>
		</section>
	</div>

	{#if poles.length}
		<div aria-hidden="true" class="h-6 w-0.5 bg-border lg:h-8"></div>

		<!-- Les pôles -->
		<div class="relative grid w-full gap-6 sm:grid-cols-2 lg:gap-4 lg:pt-5 {COLS[cols]}">
			<!-- Le trait qui relie les pôles, aux angles arrondis -->
			<div
				aria-hidden="true"
				class="absolute top-0 hidden h-5 rounded-t-2xl border-2 border-b-0 border-border lg:block"
				style:left={barInset}
				style:right={barInset}
			></div>
			{#each poles as pole, p (pole.id)}
				{@const c = poleColor(pole.color)}
				{@const Icon = orgIcon(pole.icon) ?? Users}
				<section
					aria-labelledby="pole-{pole.id}"
					class="relative flex flex-col items-center gap-3 rounded-2xl border p-3 {c.col}"
				>
					<div
						aria-hidden="true"
						class="absolute -top-5 left-1/2 hidden h-5 w-0.5 -translate-x-1/2 bg-border lg:block"
					></div>
					{#if editing}
						<div class="flex w-full items-center justify-between {c.text}">
							<OrgMoveButtons
								action="?/movePole"
								id={pole.id}
								label={pole.name}
								first={p === 0}
								last={p === poles.length - 1}
							/>
							<button
								type="button"
								onclick={() => onEditPole?.(pole)}
								class="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium hover:bg-black/5"
							>
								<Pencil class="size-3.5" /> Modifier
							</button>
						</div>
					{/if}
					<h2
						id="pole-{pole.id}"
						class="flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2 font-semibold {c.head}"
					>
						<span
							class="inline-flex size-8 shrink-0 items-center justify-center rounded-full border {c.col}"
						>
							<Icon class="size-4" />
						</span>
						{pole.name}
						<span class="text-xs font-normal opacity-70">· {pole.count}</span>
					</h2>

					{#if pole.lead}
						<div class="flex flex-col items-center gap-1 text-center">
							<OrgAvatar
								person={pole.lead}
								color={pole.color}
								size="lg"
								dimmed={searching && !matches(pole.lead)}
								{onPick}
							/>
							<span class="text-sm font-medium">{pole.lead.name}</span>
							<span class="text-xs text-muted-foreground">Responsable</span>
						</div>
					{:else}
						<p class="text-xs text-muted-foreground">Pas de responsable</p>
					{/if}

					{#if pole.groups.length}
						<ul class="flex w-full flex-col gap-2">
							{#each pole.groups as group (group.fonction)}
								{@const key = groupKey(pole.id, group.fonction)}
								{@const expanded = isOpen(key, group.people)}
								<li class="rounded-xl border p-2.5 {c.card}">
									<button
										type="button"
										aria-expanded={expanded}
										onclick={() => toggle(key)}
										class="flex w-full items-center justify-between gap-2 rounded-md text-left text-xs font-medium text-muted-foreground hover:text-foreground"
									>
										<span>{group.fonction} · {group.people.length}</span>
										<ChevronDown
											class="size-3.5 shrink-0 transition-transform {expanded ? 'rotate-180' : ''}"
										/>
									</button>
									{#if expanded}
										<ul class="mt-2 flex flex-col">
											{#each group.people as person (person.id)}
												<li>
													<button
														type="button"
														onclick={() => onPick(person)}
														class="flex w-full items-center gap-2 rounded-md px-1 py-1 text-left text-sm hover:bg-muted {searching &&
														!matches(person)
															? 'opacity-40'
															: ''}"
													>
														<span
															aria-hidden="true"
															class="inline-flex size-6 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold {c.dot}"
															>{person.initials}</span
														>
														<span class="truncate">{person.name}</span>
													</button>
												</li>
											{/each}
										</ul>
									{:else}
										<div class="mt-2 flex items-center">
											<div class="flex -space-x-1.5 pl-0.5">
												{#each group.people.slice(0, STACK) as person (person.id)}
													<OrgAvatar {person} color={pole.color} size="sm" {onPick} />
												{/each}
											</div>
											{#if group.people.length > STACK}
												<button
													type="button"
													onclick={() => toggle(key)}
													class="ml-2 text-xs font-medium text-muted-foreground hover:text-foreground"
												>
													+{group.people.length - STACK}
												</button>
											{/if}
										</div>
									{/if}
								</li>
							{/each}
						</ul>
					{/if}
				</section>
			{/each}
		</div>
	{/if}
</div>
