<script lang="ts">
	import { urlFilter, syncFiltersToUrl } from '#lib/navigation/urlFilters.svelte.ts';
	import { filterChips } from '#lib/tables/filterChips.ts';
	import { fade, fly } from 'svelte/transition';
	import { untrack } from 'svelte';
	import { toast } from 'svelte-sonner';
	import ListDetailLayout from '#lib/components/layout/ListDetailLayout.svelte';
	import StatCards from '#lib/components/cards/StatCards.svelte';
	import TableToolbar from '#lib/components/tables/TableToolbar.svelte';
	import SelectField from '#lib/components/fields/SelectField.svelte';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import { Badge } from '#lib/components/ui/badge/index.ts';
	import { ChevronRight, CircleQuestionMark, Hand, List, UserRound } from '@lucide/svelte';
	import SegmentedTabs from '#lib/components/tabs/SegmentedTabs.svelte';
	import SosPanel from '#lib/components/sos/SosPanel.svelte';
	import TaskOverview, { type OverviewItem } from '#lib/components/tasks/TaskOverview.svelte';
	import PanelCloseButton from '#lib/components/layout/PanelCloseButton.svelte';
	import type { Task } from '#lib/tasks/tasks.ts';
	import SosCreateDialog from '#lib/components/sos/SosCreateDialog.svelte';
	import NewCatDialog from '#lib/components/cats/NewCatDialog.svelte';
	import NewCatKindDialog from '#lib/components/cats/free/NewCatKindDialog.svelte';
	import NewFreeCatDialog from '#lib/components/cats/free/NewFreeCatDialog.svelte';
	import {
		SOS_CATEGORY,
		SOS_CATEGORY_OPTIONS,
		SOS_STATUS,
		SOS_STATUS_ORDER
	} from '#lib/constants/sos.ts';
	import { formatDateNum } from '#lib/utils/date.ts';
	import { formatAddress } from '#lib/utils/geo.ts';
	import { desktop } from '#lib/utils/media.svelte.ts';
	import {
		linkedId,
		rememberSelection,
		scrollToRow,
		takeNewParam
	} from '#lib/navigation/entityLink.ts';
	import { afterNavigate } from '$app/navigation';
	import type { SosView } from '#lib/server/sos/queries.ts';

	let { data } = $props();

	// « + SOS » depuis le dashboard (?nouveau=1) : le formulaire s'ouvre tout de suite
	let newSosOpen = $state(false);
	afterNavigate(() => {
		if (takeNewParam()) newSosOpen = true;
	});

	const sosList = $derived(data.sosList);

	// ===== LES ONGLETS : quels SOS on regarde =====
	// Admin : « À valider » (par défaut) / « Tous les SOS » / « Mes SOS » ;
	// bénévoles : « Tous les SOS » (par défaut) / « Mes SOS ».
	// « Tous » : les SOS validés, visibles par toutes ; « Mes SOS » : ceux que je traite ou où je
	// suis en renfort
	type View = 'PENDING' | 'ALL' | 'MINE';
	// svelte-ignore state_referenced_locally
	const DEFAULT_VIEW: View = data.isAdmin ? 'PENDING' : 'ALL';
	const VIEWS: View[] = ['PENDING', 'ALL', 'MINE'];
	const urlView = urlFilter('vue', DEFAULT_VIEW) as View;
	let view = $state<View>(
		// svelte-ignore state_referenced_locally
		VIEWS.includes(urlView) && (data.isAdmin || urlView !== 'PENDING') ? urlView : DEFAULT_VIEW
	);

	const isMine = (sos: SosView) =>
		sos.handledById === data.userId || sos.helperIds.includes(data.userId);
	const inView = (sos: SosView, which: View) =>
		which === 'PENDING'
			? sos.status === 'PENDING'
			: sos.status !== 'PENDING' && (which === 'ALL' || isMine(sos));

	const tabs = $derived([
		...(data.isAdmin
			? [
					{
						key: 'PENDING' as const,
						label: 'À valider',
						icon: CircleQuestionMark,
						count: sosList.filter((s) => s.status === 'PENDING').length,
						countClass: 'bg-amber-100 text-amber-800'
					}
				]
			: []),
		{ key: 'ALL' as const, label: 'Tous les SOS', shortLabel: 'Tous', icon: List },
		{
			key: 'MINE' as const,
			label: 'Mes SOS',
			icon: UserRound,
			// Ceux que je traite en ce moment
			count: sosList.filter((s) => isMine(s) && s.status === 'IN_PROGRESS').length
		}
	]);

	// « + Nouveau SOS » fait ~140 px : s'il ne tient plus à côté des onglets, on garde le « + »
	// (mesuré, car la place dépend du nombre d'onglets et de leurs nombres ; comme la page Chats)
	// (~150 px pour le bouton + l'écart de 8 px)
	const NEW_BUTTON_FULL_WIDTH = 160;
	let headerWidth = $state(0);
	let tabsWidth = $state(0);
	const compactNewButton = $derived(
		headerWidth > 0 && headerWidth - tabsWidth < NEW_BUTTON_FULL_WIDTH
	);

	// ===== FILTRES (valeur '' = pas de filtre) =====
	// Les statuts d'un SOS validé (« À valider » a son onglet)
	const STATUS_OPTIONS = SOS_STATUS_ORDER.filter((value) => value !== 'PENDING').map((value) => ({
		value,
		label: SOS_STATUS[value].label
	}));

	// Dans la liste : « Tous les statuts » en premier (valeur '' = pas de filtre)
	const STATUS_CHOICES = [{ value: '', label: 'Tous les statuts' }, ...STATUS_OPTIONS];
	// « Par moi » : c'est l'onglet « Mes SOS »
	const HANDLER_OPTIONS = [{ value: 'NONE', label: 'Par personne' }];
	const HANDLER_CHOICES = [{ value: '', label: 'Par tout le monde' }, ...HANDLER_OPTIONS];

	let statusFilter = $state(urlFilter('statut'));
	let categoryFilter = $state(urlFilter('categorie'));
	let handlerFilter = $state(urlFilter('pris'));
	let searchQuery = $state('');

	function clearFilters() {
		statusFilter = '';
		categoryFilter = '';
		handlerFilter = '';
		searchQuery = '';
	}

	/** « Pérols » → « perols » : la recherche ignore les majuscules et les accents */
	const normalize = (text: string) =>
		text
			.normalize('NFD')
			.replace(/\p{Diacritic}/gu, '')
			.toLowerCase();

	const filtered = $derived.by(() => {
		const q = normalize(searchQuery.trim());
		return sosList.filter((sos) => {
			if (!inView(sos, view)) return false;
			// Les filtres de statut et de prise en charge n'ont pas de sens sur « À valider »
			if (view !== 'PENDING' && statusFilter && sos.status !== statusFilter) return false;
			if (categoryFilter && sos.category !== categoryFilter) return false;
			if (view === 'ALL' && handlerFilter === 'NONE' && sos.handledById !== null) return false;
			if (!q) return true;
			return normalize(
				[
					sos.displayTitle,
					...sos.reporters.flatMap((reporter) => [reporter.firstName, reporter.lastName]),
					formatAddress(sos),
					sos.handledByName,
					...sos.helpers.map((helper) => helper.name)
				]
					.filter(Boolean)
					.join(' ')
			).includes(q);
		});
	});

	// ===== STATS =====
	const yearStart = new Date(new Date().getFullYear(), 0, 1);
	const statCards = $derived([
		// Pour l'admin : ceux qui attendent sa validation
		...(data.isAdmin
			? [
					{
						label: 'À valider',
						value: sosList.filter((s) => s.status === 'PENDING').length,
						icon: 'CircleQuestionMark',
						theme: 'urgent'
					}
				]
			: []),
		{
			label: 'À prendre',
			value: sosList.filter((s) => s.status === 'NEW').length,
			icon: 'alert',
			theme: 'dog'
		},
		{
			label: 'En cours',
			value: sosList.filter((s) => s.status === 'IN_PROGRESS').length,
			icon: 'clock',
			theme: 'pending'
		},
		{
			label: 'Clôturés cette année',
			value: sosList.filter(
				(s) => s.status === 'CLOSED' && s.closedAt && new Date(s.closedAt) >= yearStart
			).length,
			icon: 'CircleCheck',
			theme: 'activ'
		},
		{
			label: 'Chats pris en charge cette année',
			value: sosList
				.filter((s) => new Date(s.reportedAt) >= yearStart)
				.reduce((sum, s) => sum + s.cats.length, 0),
			icon: 'cat',
			theme: 'cats'
		}
	]);

	// ===== SÉLECTION (comme les pages Chats, FA, Bénévoles) =====
	let selectedId = $state<string | null>(null);
	const selected = $derived(sosList.find((sos) => sos.id === selectedId) ?? null);
	let mobilePanelOpen = $state(false);

	function select(id: string) {
		selectedId = id;
		if (!desktop.current) mobilePanelOpen = true;
	}

	function handleSelect(id: string) {
		select(id);
		rememberSelection(id);
	}

	// Arrivée par un lien (?id=…), ex : « Voir le SOS » depuis la fiche d'un chat
	$effect(() => {
		const id = linkedId();
		if (id && id !== untrack(() => selectedId)) untrack(() => openFromLink(id));
	});

	function openFromLink(id: string) {
		const sos = sosList.find((s) => s.id === id);
		if (!sos) {
			toast.error("Ce SOS n'existe plus.");
			return;
		}
		// Pas dans l'onglet affiché ou caché par un filtre : le bon onglet, sans filtres
		if (!filtered.some((s) => s.id === id)) {
			clearFilters();
			if (!inView(sos, view)) view = sos.status === 'PENDING' ? 'PENDING' : 'ALL';
		}
		select(id);
		scrollToRow(id);
	}

	// Un SOS saisi à la main : il attend la validation. L'admin le voit tout de suite (pour le
	// valider) ; une bénévole ne voit pas les SOS à valider : le message suffit
	function openCreated(id: string) {
		if (!data.isAdmin) return;
		clearFilters();
		view = 'PENDING';
		handleSelect(id);
	}

	// « C'est le même SOS » : celui à valider a disparu, on ouvre celui qui l'a reçu
	function openMerged(id: string) {
		const target = sosList.find((s) => s.id === id);
		clearFilters();
		if (target && !inView(target, view)) view = target.status === 'PENDING' ? 'PENDING' : 'ALL';
		handleSelect(id);
	}

	// ===== « Créer un chat » depuis le SOS choisi =====
	let newCatOpen = $state(false);
	// D'abord le type : chat asso (le formulaire habituel) ou chat libre
	let newCatKindOpen = $state(false);
	let newFreeCatOpen = $state(false);
	let newCatSos = $state<SosView | null>(null);
	const newCatOrigin = $derived.by(() => {
		const place = newCatSos ? formatAddress(newCatSos) : null;
		return place ? `SOS · ${place}` : 'SOS';
	});

	function createCat(sos: SosView) {
		newCatSos = sos;
		newCatKindOpen = true;
	}

	const panelTitle = $derived(selected ? selected.displayTitle : 'Détail du SOS');

	// ===== « À FAIRE SUR LES SOS » (aucun SOS ouvert) =====
	const overviewItems = $derived<OverviewItem[]>(
		data.overviewTasks.map((task) => ({ task, name: task.short }))
	);
	function openTask(task: Task) {
		openFromLink(task.link.id);
		rememberSelection(task.link.id);
	}
	function closePanel() {
		selectedId = null;
		mobilePanelOpen = false;
		rememberSelection(null);
	}

	// ===== FILTRES DANS L'ADRESSE ET PUCES DES FILTRES ACTIFS =====
	// Un rechargement garde les filtres, et le lien d'une liste filtrée peut s'envoyer
	syncFiltersToUrl(
		() => ({ vue: view, statut: statusFilter, categorie: categoryFilter, pris: handlerFilter }),
		{ vue: DEFAULT_VIEW }
	);
	const chips = $derived(
		filterChips([
			{
				name: 'Statut',
				value: view === 'PENDING' ? '' : statusFilter,
				options: STATUS_OPTIONS,
				clear: () => (statusFilter = '')
			},
			{
				name: 'Catégorie',
				value: categoryFilter,
				options: SOS_CATEGORY_OPTIONS,
				clear: () => (categoryFilter = '')
			},
			{
				name: 'Pris en charge',
				value: view === 'ALL' ? handlerFilter : '',
				options: HANDLER_OPTIONS,
				clear: () => (handlerFilter = '')
			}
		])
	);
</script>

<svelte:head>
	<title>SOS – Les Pattounes du Cœur</title>
</svelte:head>

<main in:fade={{ duration: 200 }}>
	<!-- Le titre de la page, pour les lecteurs d'écran et les moteurs de recherche -->
	<h1 class="sr-only">SOS</h1>
	<div in:fly={{ y: 20, duration: 300 }} class="flex flex-col gap-4 p-4 sm:gap-6 sm:p-6 lg:p-10">
		<!-- ================= STATS ================= -->
		<StatCards
			cards={statCards}
			class="grid-cols-2 {data.isAdmin ? 'lg:grid-cols-3 xl:grid-cols-5' : 'xl:grid-cols-4'}"
		/>

		<!-- ================= LISTE + DÉTAIL ================= -->
		<ListDetailLayout bind:open={mobilePanelOpen} title={panelTitle}>
			{#snippet list()}
				<div class="relative min-w-0 lg:col-span-2 lg:min-h-[calc(100dvh-14rem)]">
					<Card.Root class="flex flex-col lg:absolute lg:inset-0">
						<Card.Header
							class="flex shrink-0 flex-row flex-wrap items-center justify-between gap-2"
						>
							<!-- Les onglets font office de titre ; le titre reste pour les lecteurs d'écran -->
							<Card.Title class="sr-only" role="heading" aria-level={2}>
								SOS ({filtered.length})
							</Card.Title>
							<div
								class="flex w-full items-center justify-between gap-2"
								bind:clientWidth={headerWidth}
							>
								<div class="min-w-0 overflow-x-auto">
									<!-- w-max : la largeur NATURELLE des onglets (le cadre autour, lui, se tasse
									     quand la place manque : le mesurer ferait croire qu'il en reste) -->
									<div class="w-max" bind:clientWidth={tabsWidth}>
										<SegmentedTabs
											label="SOS affichés"
											bind:value={view}
											onChange={() => (statusFilter = handlerFilter = '')}
											{tabs}
											compact
										/>
									</div>
								</div>
								<!-- Pas la place à côté des onglets : le bouton devient un simple « + » -->
								<SosCreateDialog
									bind:open={newSosOpen}
									onCreated={openCreated}
									compact={compactNewButton}
								/>
							</div>
						</Card.Header>

						<Card.Content class="flex min-h-0 flex-1 flex-col gap-3">
							<TableToolbar
								bind:search={searchQuery}
								searchPlaceholder="Chercher un SOS…"
								searchLabel="Chercher un SOS par nom, lieu ou bénévole"
								onReset={clearFilters}
								{chips}
							>
								{#snippet filters()}
									{#if view !== 'PENDING'}
										<SelectField
											id="sos-filter-status"
											label=""
											options={STATUS_CHOICES}
											bind:value={statusFilter}
											placeholder="Statut"
											class="w-full sm:w-44"
										/>
									{/if}
									<SelectField
										id="sos-filter-category"
										label=""
										options={SOS_CATEGORY_OPTIONS}
										bind:value={categoryFilter}
										placeholder="Catégorie"
										class="w-full sm:w-48"
									/>
									{#if view === 'ALL'}
										<SelectField
											id="sos-filter-handler"
											label=""
											options={HANDLER_CHOICES}
											bind:value={handlerFilter}
											placeholder="Pris en charge"
											class="w-full sm:w-48"
										/>
									{/if}
								{/snippet}
							</TableToolbar>

							<div class="min-h-0 flex-1 overflow-x-auto rounded-md lg:overflow-y-auto">
								<Table.Root containerClass="overflow-visible">
									<Table.Header
										class="sticky top-0 z-10 bg-background shadow-[0_1px_0_0_var(--border)]"
									>
										<Table.Row>
											<Table.Head>Date</Table.Head>
											<Table.Head>SOS</Table.Head>
											<Table.Head class="hidden md:table-cell">Catégorie</Table.Head>
											<Table.Head>Statut</Table.Head>
											<Table.Head class="w-8 sm:hidden"
												><span class="sr-only">Ouvrir</span></Table.Head
											>
										</Table.Row>
									</Table.Header>
									<Table.Body>
										{#each filtered as sos (sos.id)}
											<Table.Row
												data-row-id={sos.id}
												onclick={() => handleSelect(sos.id)}
												class="{selectedId === sos.id
													? 'bg-accent hover:bg-accent'
													: 'hover:bg-muted/50'} h-14 cursor-pointer transition-colors"
											>
												<Table.Cell class="text-sm">{formatDateNum(sos.reportedAt)}</Table.Cell>
												<!-- Le titre (l'adresse, ou celui choisi), qui signale et qui le traite -->
												<Table.Cell class="max-w-56">
													<p class="flex min-w-0 items-center gap-1.5 font-semibold text-gray-900">
														<span class="truncate">{sos.displayTitle}</span>
														{#if sos.danger === 'YES'}
															<!-- Signalé en danger immédiat sur le formulaire : à traiter en premier -->
															<Badge class="shrink-0 bg-red-100 px-1.5 text-[10px] text-red-800"
																>Danger</Badge
															>
														{/if}
													</p>
													<p class="flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
														<span class="truncate">{sos.reportersLabel}</span>
														{#if sos.handledByName}
															<span aria-hidden="true">·</span>
															<Hand class="size-3 shrink-0" aria-label="Traité par" />
															<span class="truncate">
																{sos.handledByName}{sos.helpers.length > 0
																	? ` + ${sos.helpers.length}`
																	: ''}
															</span>
														{/if}
													</p>
												</Table.Cell>

												<Table.Cell class="hidden md:table-cell">
													{#if sos.category}
														<Badge class={SOS_CATEGORY[sos.category].color}>
															{SOS_CATEGORY[sos.category].label}
														</Badge>
													{:else}
														<span class="text-xs text-muted-foreground">—</span>
													{/if}
												</Table.Cell>
												<Table.Cell>
													<Badge class={SOS_STATUS[sos.status].color}>
														{SOS_STATUS[sos.status].label}
													</Badge>
												</Table.Cell>
												<Table.Cell class="w-8 text-muted-foreground sm:hidden">
													<ChevronRight class="size-4" />
												</Table.Cell>
											</Table.Row>
										{:else}
											<Table.Row>
												<Table.Cell colspan={6} class="text-muted-foreground py-10 text-center">
													{#if searchQuery || categoryFilter}
														Aucun SOS ne correspond à ces filtres.
													{:else if view === 'PENDING'}
														Aucun SOS à valider 🎉
													{:else if view === 'MINE' && !statusFilter}
														Vous ne traitez aucun SOS. Prenez-en un dans « Tous les SOS ».
													{:else if statusFilter === 'NEW'}
														Aucun SOS à prendre 🎉
													{:else}
														Aucun SOS ne correspond à ces filtres.
													{/if}
												</Table.Cell>
											</Table.Row>
										{/each}
									</Table.Body>
								</Table.Root>
							</div>
						</Card.Content>
					</Card.Root>
				</div>
			{/snippet}

			{#snippet detail()}
				{#if selected}
					<div class="relative h-full">
						<!-- La croix : retour à « À faire sur les SOS » -->
						<PanelCloseButton onclick={closePanel} />
						<SosPanel
							sos={selected}
							isAdmin={data.isAdmin}
							volunteers={data.volunteers}
							allSos={sosList}
							onCreateCat={createCat}
							onOpenSos={openMerged}
						/>
					</div>
				{:else}
					<!-- Aucun SOS ouvert : ce qu'il y a à faire (comme les pages Chats, FA, Bénévoles) -->
					<TaskOverview title="À faire sur les SOS" items={overviewItems} onOpen={openTask}>
						{#snippet empty()}
							<p class="text-sm text-muted-foreground">Aucun SOS en attente 🎉</p>
						{/snippet}
					</TaskOverview>
				{/if}
			{/snippet}
		</ListDetailLayout>
	</div>
</main>

<NewCatKindDialog
	bind:open={newCatKindOpen}
	onChoose={(kind) => {
		if (kind === 'ASSO') newCatOpen = true;
		else newFreeCatOpen = true;
	}}
/>

<NewCatDialog bind:open={newCatOpen} sosId={newCatSos?.id ?? null} initialOrigin={newCatOrigin} />

<!-- Chat libre : le relâchage part du lieu du SOS ; une bénévole se choisit elle-même -->
<NewFreeCatDialog
	bind:open={newFreeCatOpen}
	volunteers={data.volunteers}
	veterinarians={data.veterinarians}
	isAdmin={data.isAdmin}
	sosId={newCatSos?.id ?? null}
	initialPlace={newCatSos}
/>
