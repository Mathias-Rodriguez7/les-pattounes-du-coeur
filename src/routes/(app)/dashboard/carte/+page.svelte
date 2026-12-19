<script lang="ts">
	import { resolve } from '$app/paths';
	import { fade } from '#lib/utils/motion.ts';
	import * as Popover from '#lib/components/ui/popover/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Switch } from '#lib/components/ui/switch/index.js';
	import SelectField from '#lib/components/fields/SelectField.svelte';
	import MapView from '#lib/components/map/MapView.svelte';
	import {
		ChevronDown,
		PanelRightClose,
		PanelRightOpen,
		Search,
		TriangleAlert
	} from '@lucide/svelte';
	import { urlFilter, syncFiltersToUrl } from '#lib/navigation/urlFilters.svelte.ts';
	import { ENTITY_PAGES, ENTITY_PARAM } from '#lib/navigation/entityPages.ts';
	import { LAYER_META, pinHtml, type MapLayer, type MapPoint } from '#lib/map/points.ts';
	import { HOST_TYPE_OPTIONS } from '#lib/constants/host.ts';
	import { SOS_CATEGORY_OPTIONS, SOS_STATUS, SOS_STATUS_ORDER } from '#lib/constants/sos.ts';
	import type { PageData } from './$types';

	// La page Carte (admins) : les bénévoles, les FA et les SOS sur une carte. Une pastille par
	// couche (allumer / éteindre, et ses filtres), la carte, et à droite la liste des points
	// visibles dans la zone affichée (repliable). Un clic dans la liste centre la carte.

	let { data }: { data: PageData } = $props();

	// ===== LES COUCHES ET LEURS FILTRES (gardés dans l'adresse) =====
	let show = $state<Record<MapLayer, boolean>>({
		volunteer: urlFilter('benevoles', 'oui') === 'oui',
		host: urlFilter('fa', 'oui') === 'oui',
		sos: urlFilter('sos', 'oui') === 'oui'
	});
	let volunteerRole = $state(urlFilter('role'));
	// Par défaut : seulement les bénévoles et les FA en activité
	let volunteerActif = $state(urlFilter('etat_benevole', 'ACTIVE'));
	let hostActif = $state(urlFilter('etat_fa', 'ACTIVE'));
	let hostAvailable = $state(urlFilter('dispo'));
	let hostType = $state(urlFilter('type_fa'));
	let hostCat = $state(urlFilter('chat'));
	// SOS : par défaut, ceux à valider, à prendre et en cours
	let sosStatuses = $state(urlFilter('statuts_sos', 'PENDING,NEW,IN_PROGRESS'));
	let sosCategory = $state(urlFilter('categorie'));
	let sosPeriod = $state(urlFilter('periode'));
	let search = $state('');
	let listOpen = $state(true);

	const ROLE_OPTIONS = [
		{ value: 'MANAGER', label: 'Bénévole' },
		{ value: 'COMMUNICATION', label: 'Communication' },
		{ value: 'ADMIN', label: 'Admin' },
		{ value: 'CO_ADMIN', label: 'Co-admin' }
	];
	const ACTIF_OPTIONS = [
		{ value: 'ACTIVE', label: 'En activité' },
		{ value: 'BREAK', label: 'En pause' }
	];
	const AVAILABLE_OPTIONS = [
		{ value: 'oui', label: 'Disponible' },
		{ value: 'non', label: 'Complète' }
	];
	const CAT_OPTIONS = [
		{ value: 'avec', label: 'Avec chat' },
		{ value: 'sans', label: 'Sans chat' }
	];
	const PERIOD_OPTIONS = [
		{ value: 'mois', label: 'Ce mois-ci' },
		{ value: '12mois', label: '12 derniers mois' },
		{ value: 'annee', label: 'Cette année' }
	];
	const withAll = (label: string, options: { value: string; label: string }[]) => [
		{ value: '', label },
		...options
	];

	syncFiltersToUrl(
		() => ({
			benevoles: show.volunteer ? 'oui' : 'non',
			fa: show.host ? 'oui' : 'non',
			sos: show.sos ? 'oui' : 'non',
			role: volunteerRole,
			etat_benevole: volunteerActif,
			etat_fa: hostActif,
			dispo: hostAvailable,
			type_fa: hostType,
			chat: hostCat,
			statuts_sos: sosStatuses,
			categorie: sosCategory,
			periode: sosPeriod
		}),
		{
			benevoles: 'oui',
			fa: 'oui',
			sos: 'oui',
			etat_benevole: 'ACTIVE',
			etat_fa: 'ACTIVE',
			statuts_sos: 'PENDING,NEW,IN_PROGRESS'
		}
	);

	const statusSet = $derived(new Set(sosStatuses.split(',').filter(Boolean)));
	function toggleStatus(status: string) {
		const on = (s: string) => (s === status ? !statusSet.has(s) : statusSet.has(s));
		sosStatuses = SOS_STATUS_ORDER.filter(on).join(',');
	}

	/** Le début de la période choisie (null : depuis toujours) */
	const periodStart = $derived.by(() => {
		const now = new Date();
		if (sosPeriod === 'mois') return new Date(now.getFullYear(), now.getMonth(), 1);
		if (sosPeriod === '12mois')
			return new Date(now.getFullYear() - 1, now.getMonth(), now.getDate());
		if (sosPeriod === 'annee') return new Date(now.getFullYear(), 0, 1);
		return null;
	});

	function matches(point: MapPoint) {
		if (!show[point.layer]) return false;
		if (point.layer === 'volunteer') {
			if (volunteerRole && point.role !== volunteerRole) return false;
			if (volunteerActif && point.actif !== volunteerActif) return false;
		} else if (point.layer === 'host') {
			if (hostActif && point.actif !== hostActif) return false;
			if (hostAvailable && point.isAvailable !== (hostAvailable === 'oui')) return false;
			if (hostType && point.hostType !== hostType) return false;
			if (hostCat && point.hasCat !== (hostCat === 'avec')) return false;
		} else {
			if (!statusSet.has(point.status ?? '')) return false;
			if (sosCategory && point.category !== sosCategory) return false;
			if (periodStart && point.date && new Date(point.date) < periodStart) return false;
		}
		return true;
	}

	/** « Pérols » → « perols » : la recherche ignore les majuscules et les accents */
	const fold = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

	const filtered = $derived(data.points.filter(matches));
	const placed = $derived(filtered.filter((p) => p.latitude !== null && p.longitude !== null));
	const unplaced = $derived(filtered.filter((p) => p.latitude === null || p.longitude === null));
	const countOf = (layer: MapLayer) => placed.filter((p) => p.layer === layer).length;

	// La liste : les points de la zone visible, filtrés par la recherche
	let inView = $state<(latitude: number, longitude: number) => boolean>(() => true);
	const listed = $derived.by(() => {
		const query = fold(search.trim());
		return placed
			.filter((p) => inView(p.latitude!, p.longitude!))
			.filter((p) => !query || fold(`${p.name} ${p.place ?? ''}`).includes(query))
			.sort((a, b) => a.name.localeCompare(b.name, 'fr'));
	});

	let focus = $state<{ key: string; at: number } | null>(null);

	// ===== LISTE ↔ CARTE =====
	/** La ligne survolée (ou atteinte au clavier) : son épingle grossit */
	let hovered = $state<string | null>(null);
	/** Le point choisi (clic dans la liste ou sur une épingle) : ligne allumée, épingle grossie */
	let selected = $state<string | null>(null);
	const highlighted = $derived([hovered, selected].filter((key) => key !== null));
	let listEl = $state<HTMLUListElement>();

	function pickFromList(key: string) {
		selected = key;
		focus = { key, at: Date.now() };
	}
	/** Clic sur une épingle : on allume sa ligne et on fait défiler la liste jusqu'à elle */
	function pickFromMap(key: string) {
		selected = key;
		requestAnimationFrame(() =>
			listEl
				?.querySelector(`[data-key="${CSS.escape(key)}"]`)
				?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
		);
	}

	// La recherche recadre la carte sur ses résultats (parmi tous les points filtrés, pas
	// seulement la zone visible), une fois la frappe terminée
	let fitTo = $state<{ keys: string[]; at: number } | null>(null);
	$effect(() => {
		const query = fold(search.trim());
		if (!query) return;
		const keys = placed
			.filter((p) => fold(`${p.name} ${p.place ?? ''}`).includes(query))
			.map((p) => p.key);
		const timer = setTimeout(() => (fitTo = { keys, at: Date.now() }), 400);
		return () => clearTimeout(timer);
	});

	const PAGE_KIND = { volunteer: 'volunteer', host: 'host', sos: 'sos' } as const;
	const hrefOf = (point: MapPoint) =>
		resolve(
			`${ENTITY_PAGES[PAGE_KIND[point.layer]]}?${ENTITY_PARAM}=${encodeURIComponent(point.id)}`
		);

	function resetFilters() {
		show = { volunteer: true, host: true, sos: true };
		volunteerRole = hostAvailable = hostType = hostCat = '';
		volunteerActif = hostActif = 'ACTIVE';
		sosStatuses = 'PENDING,NEW,IN_PROGRESS';
		sosCategory = sosPeriod = search = '';
	}
</script>

<svelte:head>
	<title>Carte – Les Pattounes du Cœur</title>
</svelte:head>

<div in:fade={{ duration: 200 }} class="flex flex-col gap-4 p-4 sm:p-6 lg:p-10">
	<div class="flex flex-wrap items-center gap-2">
		<h1 class="mr-2 text-2xl font-bold">Carte</h1>

		<!-- Une pastille par couche : l'interrupteur, le nombre, et ses filtres -->
		{#each ['volunteer', 'host', 'sos'] as const as layer (layer)}
			<Popover.Root>
				<div
					class="flex items-center gap-2 rounded-full border bg-card py-1 pr-1 pl-3 text-sm {show[
						layer
					]
						? ''
						: 'opacity-60'}"
					style="border-color: {LAYER_META[layer].color}"
				>
					<Switch
						checked={show[layer]}
						onCheckedChange={(checked) => (show[layer] = checked)}
						aria-label="Afficher : {LAYER_META[layer].label}"
					/>
					<!-- L'épingle de la couche : la légende, là où on l'allume -->
					<span class="inline-flex -translate-y-px items-center" aria-hidden="true">
						<!-- eslint-disable-next-line svelte/no-at-html-tags -- construite à partir de constantes -->
						{@html pinHtml(layer, false, 18)}
					</span>
					{LAYER_META[layer].label}
					<span class="text-muted-foreground tabular-nums">{countOf(layer)}</span>
					<Popover.Trigger>
						{#snippet child({ props })}
							<Button
								{...props}
								variant="ghost"
								size="icon-sm"
								aria-label="Filtres : {LAYER_META[layer].label}"
							>
								<ChevronDown class="size-4" />
							</Button>
						{/snippet}
					</Popover.Trigger>
				</div>
				<Popover.Content class="flex w-72 flex-col gap-3">
					<p class="text-sm font-semibold">{LAYER_META[layer].label}</p>
					{#if layer === 'volunteer'}
						<SelectField
							id="map-role"
							label="Rôle"
							options={withAll('Tous les rôles', ROLE_OPTIONS)}
							bind:value={volunteerRole}
						/>
						<SelectField
							id="map-volunteer-actif"
							label="État"
							options={withAll('Tous', ACTIF_OPTIONS)}
							bind:value={volunteerActif}
						/>
					{:else if layer === 'host'}
						<SelectField
							id="map-host-actif"
							label="État"
							options={withAll('Toutes', ACTIF_OPTIONS)}
							bind:value={hostActif}
						/>
						<SelectField
							id="map-host-available"
							label="Disponibilité"
							options={withAll('Toutes', AVAILABLE_OPTIONS)}
							bind:value={hostAvailable}
						/>
						<SelectField
							id="map-host-type"
							label="Type de FA"
							options={withAll('Tous les types', HOST_TYPE_OPTIONS)}
							bind:value={hostType}
						/>
						<SelectField
							id="map-host-cat"
							label="Chats en ce moment"
							options={withAll('Avec ou sans', CAT_OPTIONS)}
							bind:value={hostCat}
						/>
					{:else}
						<fieldset class="flex flex-col gap-1.5">
							<legend class="mb-1 text-xs font-medium text-gray-700">Statut</legend>
							<div class="flex flex-wrap gap-1.5">
								{#each SOS_STATUS_ORDER as status (status)}
									<button
										type="button"
										aria-pressed={statusSet.has(status)}
										onclick={() => toggleStatus(status)}
										class="rounded-full border px-2.5 py-1 text-xs transition-colors {statusSet.has(
											status
										)
											? 'border-primary bg-primary/10 text-primary-text'
											: 'border-border text-muted-foreground hover:bg-muted'}"
									>
										{SOS_STATUS[status].label}
									</button>
								{/each}
							</div>
						</fieldset>
						<SelectField
							id="map-sos-category"
							label="Catégorie"
							options={withAll('Toutes', SOS_CATEGORY_OPTIONS)}
							bind:value={sosCategory}
						/>
						<SelectField
							id="map-sos-period"
							label="Période"
							options={withAll('Depuis toujours', PERIOD_OPTIONS)}
							bind:value={sosPeriod}
						/>
					{/if}
				</Popover.Content>
			</Popover.Root>
		{/each}

		<label class="relative ml-auto w-full sm:w-56">
			<span class="sr-only">Rechercher un nom ou un quartier</span>
			<Search
				class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
			/>
			<input
				type="search"
				bind:value={search}
				placeholder="Rechercher un nom…"
				class="h-9 w-full rounded-full border border-border bg-card pr-3 pl-9 text-sm"
			/>
		</label>
		<Button variant="ghost" size="sm" onclick={resetFilters}>Réinitialiser</Button>
		<Button
			variant="outline"
			size="sm"
			class="hidden lg:inline-flex"
			onclick={() => (listOpen = !listOpen)}
			aria-expanded={listOpen}
		>
			{#if listOpen}<PanelRightClose class="size-4" /> Replier la liste{:else}<PanelRightOpen
					class="size-4"
				/> Afficher la liste{/if}
		</Button>
	</div>

	<!-- La carte, et la liste des points visibles (repliable sur ordinateur, dessous sur téléphone) -->
	<div class="grid gap-4 {listOpen ? 'lg:grid-cols-[minmax(0,1fr)_20rem]' : ''}">
		<!-- Toute la hauteur de la fenêtre sous la barre des filtres (ordinateur) ; les adresses
		     introuvables sont dessous, en faisant défiler -->
		<div class="h-[60dvh] min-h-96 lg:h-[calc(100dvh-9.5rem)]">
			<MapView
				points={filtered}
				{focus}
				{hrefOf}
				{highlighted}
				{fitTo}
				onPick={pickFromMap}
				onBounds={(contains) => (inView = contains)}
			/>
		</div>

		<section
			class="flex max-h-[60dvh] min-h-60 flex-col overflow-hidden rounded-2xl border border-border bg-card lg:max-h-[calc(100dvh-9.5rem)] {listOpen
				? ''
				: 'lg:hidden'}"
			aria-label="Points visibles sur la carte"
		>
			<p class="border-b border-border px-4 py-3 text-sm font-semibold">
				{listed.length}
				{listed.length > 1 ? 'points visibles' : 'point visible'}
			</p>
			<ul class="flex-1 overflow-y-auto" bind:this={listEl}>
				{#each listed as point (point.key)}
					<li>
						<button
							type="button"
							data-key={point.key}
							onclick={() => pickFromList(point.key)}
							onmouseenter={() => (hovered = point.key)}
							onmouseleave={() => (hovered = null)}
							onfocus={() => (hovered = point.key)}
							onblur={() => (hovered = null)}
							aria-current={selected === point.key ? 'true' : undefined}
							class="flex w-full items-center gap-3 border-b border-border/70 px-4 py-2.5 text-left transition-colors hover:bg-muted/60 {selected ===
							point.key
								? 'bg-primary/10 shadow-[inset_3px_0_0_var(--color-primary)]'
								: ''}"
						>
							<!-- La même épingle que sur la carte (grise : en pause, arrêtée ou close) -->
							<span class="inline-flex -translate-y-px items-center" aria-hidden="true">
								<!-- eslint-disable-next-line svelte/no-at-html-tags -- construite à partir de constantes -->
								{@html pinHtml(point.layer, point.faded, 18)}
							</span>
							<span class="flex min-w-0 flex-col">
								<span class="truncate text-sm font-medium">{point.name}</span>
								<span class="truncate text-xs text-muted-foreground">
									{[point.detail, point.place].filter(Boolean).join(' · ')}
								</span>
							</span>
						</button>
					</li>
				{:else}
					<li class="px-4 py-6 text-center text-sm text-muted-foreground">
						Aucun point dans cette zone.
					</li>
				{/each}
			</ul>
		</section>
	</div>

	<!-- Les adresses que le service n'a pas trouvées : à corriger dans la fiche -->
	{#if unplaced.length > 0}
		<section
			class="rounded-2xl border border-border bg-card p-4 text-sm"
			aria-label="Adresses introuvables"
		>
			<p class="flex items-center gap-2 font-semibold">
				<TriangleAlert class="size-4 text-amber-600" aria-hidden="true" />
				{unplaced.length}
				{unplaced.length > 1 ? 'adresses introuvables' : 'adresse introuvable'}
				<span class="font-normal text-muted-foreground">· pas sur la carte</span>
			</p>
			<ul class="mt-2 flex flex-col gap-1">
				{#each unplaced as point (point.key)}
					<li class="text-muted-foreground">
						{point.name} ({LAYER_META[point.layer].label.toLowerCase()}) ·
						{point.fullAddress ?? 'aucune adresse'} —
						<a href={hrefOf(point)} class="text-primary-text underline">corriger</a>
					</li>
				{/each}
			</ul>
		</section>
	{/if}
</div>
