<script lang="ts">
	import { urlFilter, syncFiltersToUrl } from '#lib/navigation/urlFilters.svelte.ts';
	import { filterChips } from '#lib/tables/filterChips.ts';
	import ListDetailLayout from '#lib/components/layout/ListDetailLayout.svelte';
	import { desktop } from '#lib/utils/media.svelte.ts';
	import StatCards from '#lib/components/cards/StatCards.svelte';
	import CandidateRow from '#lib/components/invitations/CandidateRow.svelte';
	import CandidatePanel from '#lib/components/invitations/CandidatePanel.svelte';
	import PendingCandidatesBanner from '#lib/components/invitations/PendingCandidatesBanner.svelte';
	import { Badge } from '#lib/components/ui/badge/index.ts';
	import {
		PENDING_FILTER,
		PENDING_FILTER_OPTION,
		matchesCandidateSearch
	} from '#lib/constants/invitation.ts';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import { Button } from '#lib/components/ui/button/index.ts';
	import Icon from '#lib/components/Icon.svelte';
	import { getGradientStyle } from '#lib/utils/iconThemes.ts';
	import VolunteerRow from '#lib/components/volunteers/VolunteerRow.svelte';
	import VolunteerPanel from '#lib/components/volunteers/VolunteerPanel.svelte';
	import NewVolunteerDialog from '#lib/components/volunteers/NewVolunteerDialog.svelte';
	import { BLACKLIST_FILTER_OPTIONS, matchesBlacklistFilter } from '#lib/constants/blacklist.ts';
	import SelectField from '#lib/components/fields/SelectField.svelte';
	import {
		OUTSIDE_MONTPELLIER,
		VOLUNTEER_ROLE_OPTIONS,
		VOLUNTEER_SORT_OPTIONS,
		VOLUNTEER_STATUS_OPTIONS,
		VOLUNTEER_TASKS_FILTER_OPTIONS,
		roleColors
	} from '#lib/constants/volunteer.js';
	import { DISTRICT_OPTIONS } from '#lib/utils/districts.ts';
	import { countByUrgency } from '#lib/tasks/board.ts';
	import type { Task } from '#lib/tasks/tasks.ts';
	import { applySnoozes } from '#lib/tasks/snooze.ts';
	import { page } from '$app/state';
	import { fade, fly } from '#lib/utils/motion.ts';
	import TableToolbar from '#lib/components/tables/TableToolbar.svelte';
	import { untrack } from 'svelte';
	import { toast } from 'svelte-sonner';
	import {
		linkedId,
		rememberSelection,
		scrollToRow,
		takeNewParam
	} from '#lib/navigation/entityLink.ts';
	import { afterNavigate, goto } from '$app/navigation';
	import TaskOverview, { type OverviewItem } from '#lib/components/tasks/TaskOverview.svelte';
	import PanelCloseButton from '#lib/components/layout/PanelCloseButton.svelte';
	import LongPauseList from '#lib/components/tasks/LongPauseList.svelte';
	import { taskHref } from '#lib/navigation/taskHref.ts';

	const { data } = $props();

	const volunteers = $derived(data.volunteers);
	const stats = $derived(data.stats);

	const candidates = $derived(data.invitations);

	// La ligne choisie : une bénévole, ou une candidature (invitation pas encore acceptée)
	let selectedVolunteerId = $state<string | null>(null);
	const selectedVolunteer = $derived(volunteers.find((v) => v.id === selectedVolunteerId) ?? null);
	const selectedCandidate = $derived(candidates.find((c) => c.id === selectedVolunteerId) ?? null);
	const selectedVolunteerName = $derived(
		selectedVolunteer
			? `${selectedVolunteer.profil.firstName} ${selectedVolunteer.profil.lastName}`
			: (selectedCandidate?.name ?? 'Détail du bénévole')
	);

	// Tiroir du détail : utilisé uniquement sur mobile
	let mobilePanelOpen = $state(false);

	let searchQuery = $state('');
	let actifFilter = $state(urlFilter('statut', 'ACTIVE'));
	let blacklistFilter = $state(urlFilter('blacklist'));
	let roleFilter = $state(urlFilter('role'));
	let newVolunteerOpen = $state(false);
	// « Modifier » une candidature : le formulaire de création, pré-rempli, qui renvoie un lien
	let editCandidateOpen = $state(false);
	const editCandidateData = $derived(
		selectedCandidate ? { ...selectedCandidate.person, role: selectedCandidate.role } : null
	);

	// « Créer » depuis le dashboard (?nouveau=1) : le formulaire s'ouvre tout de suite
	afterNavigate(() => {
		if (takeNewParam()) newVolunteerOpen = true;
	});

	// ===== TÂCHES : ce que chaque bénévole a à faire (calculé par le serveur) =====
	// Ce qu'elle a mis de côté (« Plus tard ») sort de ses compteurs, mais reste dans son panneau
	const now = new Date();
	const boards = $derived(
		Object.fromEntries(
			Object.entries(data.tasksByVolunteer).map(([id, list]) => [
				id,
				applySnoozes(list, data.snoozesByVolunteer[id] ?? [], now)
			])
		)
	);
	const NO_TASKS: Task[] = [];
	const tasksOf = (id: string) => boards[id]?.active ?? NO_TASKS;
	const snoozedOf = (id: string) => boards[id]?.snoozed ?? [];
	const urgentCount = (id: string) => countByUrgency(tasksOf(id)).URGENT;

	// Le dashboard y mène avec ?taches=URGENT : on part de ce filtre, triées par tâches
	const initialTasksFilter = page.url.searchParams.get('taches') ?? '';
	let tasksFilter = $state(initialTasksFilter);
	let sortBy = $state(initialTasksFilter ? 'TASKS' : 'RECENT');
	// Le lieu : un quartier de Montpellier, ou « Autres villes »
	let placeFilter = $state(urlFilter('lieu'));
	const placeOptions = [
		...DISTRICT_OPTIONS,
		{ value: OUTSIDE_MONTPELLIER, label: 'Autres villes' }
	];

	// Le filtre « Statut » propose aussi « En attente de validation » : les candidatures seules
	const statusOptions = [...VOLUNTEER_STATUS_OPTIONS, PENDING_FILTER_OPTION];
	const showCandidates = $derived(actifFilter === PENDING_FILTER);
	const filteredCandidates = $derived(
		showCandidates ? candidates.filter((c) => matchesCandidateSearch(c, searchQuery)) : []
	);

	function showPendingCandidates() {
		clearFilters();
		actifFilter = PENDING_FILTER;
	}

	// Candidature annulée : plus rien à afficher
	function handleCandidateCancelled() {
		selectedVolunteerId = null;
		mobilePanelOpen = false;
		rememberSelection(null);
	}

	// Lien renvoyé : c'est une NOUVELLE invitation, on la sélectionne
	function handleCandidateResent(invitationId: string) {
		selectedVolunteerId = invitationId;
		rememberSelection(invitationId);
	}

	// ===== LA VUE D'ENSEMBLE : ce qu'il y a à faire (quand aucune ligne n'est choisie) =====
	const overviewItems = $derived<OverviewItem[]>(
		data.overviewTasks.map((task) => ({
			task,
			name: task.short,
			// Une bénévole ou une invitation : ici
			external: task.link.kind !== 'volunteer'
		}))
	);

	// Une bénévole (ou une invitation) s'ouvre ici ; une candidature sur sa page, panneau ouvert
	function openTask(task: Task) {
		if (task.link.kind === 'volunteer') {
			openFromLink(task.link.id);
			rememberSelection(task.link.id);
		} else {
			goto(taskHref(task.link, data.isAdmin, task.rule));
		}
	}

	// La croix du panneau : retour à la vue d'ensemble
	function closePanel() {
		selectedVolunteerId = null;
		mobilePanelOpen = false;
		rememberSelection(null);
	}

	function selectVolunteer(volunteerId: string) {
		selectedVolunteerId = volunteerId;
		if (!desktop.current) mobilePanelOpen = true;
	}

	// Clic sur une ligne : on garde aussi son id dans l'adresse (le bouton « Retour » la rouvrira)
	function handleSelectVolunteer(volunteerId: string) {
		selectVolunteer(volunteerId);
		rememberSelection(volunteerId);
	}

	// Arrivée par un nom cliquable (?id=…) : on ouvre son panneau
	$effect(() => {
		const id = linkedId();
		if (id && id !== untrack(() => selectedVolunteerId)) untrack(() => openFromLink(id));
	});

	function openFromLink(id: string) {
		// Une candidature : on passe sur le filtre « En attente »
		if (candidates.some((c) => c.id === id)) {
			showPendingCandidates();
			selectVolunteer(id);
			scrollToRow(id);
			return;
		}
		if (!volunteers.some((v) => v.id === id)) {
			toast.error('Ce bénévole n’est plus dans la liste.');
			return;
		}
		// Cachée par un filtre (ex : en pause, alors que la liste montre « Actif ») : on les retire
		if (!filteredVolunteers.some((v) => v.id === id)) {
			clearFilters();
			if (!filteredVolunteers.some((v) => v.id === id)) actifFilter = '';
		}
		selectVolunteer(id);
		scrollToRow(id);
	}

	function clearFilters() {
		actifFilter = 'ACTIVE';
		blacklistFilter = '';
		roleFilter = '';
		searchQuery = '';
		tasksFilter = '';
		placeFilter = '';
		sortBy = 'RECENT';
	}

	const statCards = $derived([
		{
			label: 'Bénévoles dans l’association',
			value: stats.totalVolunteers,
			icon: 'users',
			theme: 'cats'
		},
		{ label: 'Profils incomplets', value: stats.incompleteProfiles, icon: 'alert', theme: 'dog' },
		{ label: 'En activité', value: stats.activeVolunteers, icon: 'CirclePlay', theme: 'activ' },
		{ label: 'En pause', value: stats.pausedVolunteers, icon: 'CirclePause', theme: 'break' },
		{
			label: 'Recrutés cette année',
			value: stats.recruitedThisYear,
			icon: 'Handshake',
			theme: 'adoptions'
		}
	]);

	const filteredVolunteers = $derived.by(() => {
		let filtered = volunteers;

		if (actifFilter) filtered = filtered.filter((v) => v.actif === actifFilter);
		if (blacklistFilter)
			filtered = filtered.filter((v) =>
				matchesBlacklistFilter(blacklistFilter, v.profil.blacklists)
			);
		if (roleFilter) filtered = filtered.filter((v) => v.role === roleFilter);
		if (tasksFilter === 'URGENT') filtered = filtered.filter((v) => urgentCount(v.id) > 0);
		if (tasksFilter === 'ANY') filtered = filtered.filter((v) => tasksOf(v.id).length > 0);
		if (tasksFilter === 'NONE') filtered = filtered.filter((v) => tasksOf(v.id).length === 0);
		if (placeFilter === OUTSIDE_MONTPELLIER) {
			filtered = filtered.filter((v) => v.profil.city?.trim().toLowerCase() !== 'montpellier');
		} else if (placeFilter) {
			filtered = filtered.filter((v) => v.profil.district === placeFilter);
		}

		const query = searchQuery.trim().toLowerCase();
		if (query) {
			filtered = filtered.filter((v) => {
				const fullName = `${v.profil.firstName ?? ''} ${v.profil.lastName ?? ''}`.toLowerCase();
				return fullName.includes(query);
			});
		}

		// Le tri : les plus récentes (ordre du serveur), le plus de tâches (urgentes d'abord), le nom
		if (sortBy === 'TASKS') {
			filtered = [...filtered].sort(
				(a, b) =>
					urgentCount(b.id) - urgentCount(a.id) || tasksOf(b.id).length - tasksOf(a.id).length
			);
		} else if (sortBy === 'NAME') {
			filtered = [...filtered].sort((a, b) =>
				`${a.profil.firstName} ${a.profil.lastName}`.localeCompare(
					`${b.profil.firstName} ${b.profil.lastName}`,
					'fr'
				)
			);
		}

		return filtered;
	});

	// En-têtes cohérents avec les données affichées par VolunteerRow
	const countColumns = [
		{ icon: 'cat', theme: 'cats', title: 'Chats suivis' },
		{ icon: 'clipboard', theme: 'pending', title: 'Formulaires assignés' }
	];

	// ===== FILTRES DANS L'ADRESSE ET PUCES DES FILTRES ACTIFS =====
	// Un rechargement garde les filtres, et le lien d'une liste filtrée peut s'envoyer
	syncFiltersToUrl(
		() => ({
			statut: actifFilter,
			role: roleFilter,
			taches: tasksFilter,
			lieu: placeFilter,
			blacklist: blacklistFilter
		}),
		{ statut: 'ACTIVE' }
	);
	const chips = $derived(
		filterChips([
			{
				name: 'Statut',
				value: actifFilter,
				options: statusOptions,
				clear: () => (actifFilter = '')
			},
			{
				name: 'Rôle',
				value: roleFilter,
				options: VOLUNTEER_ROLE_OPTIONS,
				clear: () => (roleFilter = '')
			},
			{
				name: 'Tâches',
				value: tasksFilter,
				options: VOLUNTEER_TASKS_FILTER_OPTIONS,
				clear: () => (tasksFilter = '')
			},
			{ name: 'Lieu', value: placeFilter, options: placeOptions, clear: () => (placeFilter = '') },
			{
				name: 'Blacklist',
				value: blacklistFilter,
				options: BLACKLIST_FILTER_OPTIONS,
				clear: () => (blacklistFilter = '')
			}
		])
	);
</script>

<svelte:head>
	<title>Bénévoles – Les Pattounes du Cœur</title>
</svelte:head>

<div in:fade={{ duration: 200 }}>
	<!-- Le titre de la page, pour les lecteurs d'écran et les moteurs de recherche -->
	<h1 class="sr-only">Bénévoles</h1>
	<div in:fly={{ y: 20, duration: 300 }} class="flex flex-col gap-4 p-4 sm:gap-6 sm:p-6 lg:p-10">
		<!-- ================= STATS ================= -->
		<StatCards cards={statCards} class="grid-cols-2 sm:grid-cols-3 xl:grid-cols-5" />

		<!-- ================= LISTE + DÉTAIL ================= -->
		<ListDetailLayout bind:open={mobilePanelOpen} title={selectedVolunteerName}>
			{#snippet list()}
				<!-- LISTE : sur PC, sa hauteur suit celle du panneau (avec une hauteur minimale) -->
				<div class="relative min-w-0 lg:col-span-2 lg:min-h-[calc(100dvh-14rem)]">
					<Card.Root class="flex flex-col lg:absolute lg:inset-0">
						<Card.Header
							class="flex shrink-0 flex-row flex-wrap items-center justify-between gap-2"
						>
							<Card.Title class="text-xl font-bold sm:text-2xl">
								Bénévoles
								<span class="text-base font-normal text-muted-foreground">
									({showCandidates ? filteredCandidates.length : filteredVolunteers.length})
								</span>
							</Card.Title>
							<Button class="rounded-2xl" size="sm" onclick={() => (newVolunteerOpen = true)}>
								<Icon name="plus" class="h-4 w-4" />
								<span class="hidden sm:inline">Nouveau bénévole</span>
								<span class="sm:hidden">Ajouter</span>
							</Button>
						</Card.Header>

						<Card.Content class="flex min-h-0 flex-1 flex-col gap-3">
							<!-- Filtres -->
							<TableToolbar
								bind:search={searchQuery}
								searchPlaceholder="Chercher un bénévole…"
								searchLabel="Chercher un bénévole par nom"
								onReset={clearFilters}
								{chips}
							>
								{#snippet filters()}
									<SelectField
										id="volunteer-status-filter"
										label=""
										options={statusOptions}
										bind:value={actifFilter}
										placeholder="Statut"
										class="w-32"
									/>
									<SelectField
										id="volunteer-role-filter"
										label=""
										options={VOLUNTEER_ROLE_OPTIONS}
										bind:value={roleFilter}
										placeholder="Rôle"
										class="w-32"
									/>
									<SelectField
										id="volunteer-tasks-filter"
										label=""
										options={VOLUNTEER_TASKS_FILTER_OPTIONS}
										bind:value={tasksFilter}
										placeholder="Tâches"
										class="w-40"
									/>
									<SelectField
										id="volunteer-place-filter"
										label=""
										options={placeOptions}
										bind:value={placeFilter}
										placeholder="Lieu"
										class="w-40"
									/>
									<SelectField
										id="volunteer-sort"
										label=""
										options={VOLUNTEER_SORT_OPTIONS}
										bind:value={sortBy}
										placeholder="Tri"
										class="w-40"
									/>
									<SelectField
										id="volunteer-blacklist-filter"
										label=""
										options={BLACKLIST_FILTER_OPTIONS}
										bind:value={blacklistFilter}
										placeholder="Blacklist"
										class="w-40"
									/>
								{/snippet}
							</TableToolbar>

							<!-- Les candidatures en attente : un clic applique le filtre -->
							<PendingCandidatesBanner
								count={candidates.length}
								active={showCandidates}
								onShow={showPendingCandidates}
								onHide={clearFilters}
							/>

							<!-- Tableau : prend l'espace restant et défile dans la carte sur PC -->
							<div class="min-h-0 flex-1 overflow-x-auto rounded-md lg:overflow-y-auto">
								<Table.Root containerClass="overflow-visible">
									<Table.Header
										class="sticky top-0 z-10 bg-background shadow-[0_1px_0_0_var(--border)]"
									>
										<Table.Row>
											<Table.Head>Nom</Table.Head>
											<Table.Head class="hidden sm:table-cell">Quartier</Table.Head>
											{#each countColumns as col (col.title)}
												<Table.Head title={col.title} class="hidden text-center sm:table-cell">
													<div class="flex justify-center text-white">
														<Icon
															name={col.icon}
															withWrapper={true}
															wrapperClass="flex h-8 w-8 items-center justify-center rounded-lg"
															style="background: {getGradientStyle(col.theme)}"
															iconClass="h-5 w-5"
														/>
													</div>
												</Table.Head>
											{/each}
											<Table.Head class="text-center">
												À faire
												<span class="block text-[10px] font-bold whitespace-nowrap">
													<span class="text-red-700">urgent</span> ·
													<span class="text-amber-700">semaine</span>
												</span>
											</Table.Head>
											<!-- Colonne de la flèche : mobile uniquement -->
											<Table.Head class="w-8 sm:hidden">
												<span class="sr-only">Ouvrir</span>
											</Table.Head>
										</Table.Row>
									</Table.Header>
									<Table.Body>
										{#if showCandidates}
											{#each filteredCandidates as candidate (candidate.id)}
												<CandidateRow
													{candidate}
													columns={6}
													onclick={() => handleSelectVolunteer(candidate.id)}
													isSelected={selectedVolunteerId === candidate.id}
												/>
											{:else}
												<Table.Row>
													<Table.Cell colspan={7} class="text-muted-foreground py-10 text-center">
														Aucune candidature en attente.
													</Table.Cell>
												</Table.Row>
											{/each}
										{:else}
											{#each filteredVolunteers as volunteer (volunteer.id)}
												<VolunteerRow
													{volunteer}
													tasks={tasksOf(volunteer.id)}
													onclick={() => handleSelectVolunteer(volunteer.id)}
													isSelected={selectedVolunteerId === volunteer.id}
												/>
											{:else}
												<Table.Row>
													<Table.Cell colspan={7} class="text-muted-foreground py-10 text-center">
														Aucun bénévole ne correspond à ces filtres.
													</Table.Cell>
												</Table.Row>
											{/each}
										{/if}
									</Table.Body>
								</Table.Root>
							</div>
						</Card.Content>
					</Card.Root>
				</div>
			{/snippet}

			{#snippet detail()}
				<div class="relative h-full">
					{#if selectedCandidate || selectedVolunteer}
						<PanelCloseButton onclick={closePanel} />
					{/if}
					{#if selectedCandidate}
						<CandidatePanel
							candidate={selectedCandidate}
							documentName="le Manuel de la gestionnaire"
							isAdmin={data.isAdmin}
							onResent={handleCandidateResent}
							onCancelled={handleCandidateCancelled}
							onEdit={() => (editCandidateOpen = true)}
						>
							{#snippet details()}
								<div class="flex items-center gap-2">
									<span class="text-muted-foreground">Rôle prévu :</span>
									<Badge class={selectedCandidate.role ? roleColors[selectedCandidate.role] : ''}>
										{VOLUNTEER_ROLE_OPTIONS.find((r) => r.value === selectedCandidate.role)
											?.label ?? '—'}
									</Badge>
								</div>
							{/snippet}
						</CandidatePanel>
					{:else if selectedVolunteer}
						<VolunteerPanel
							volunteer={selectedVolunteer}
							isAdmin={data.isAdmin}
							tasks={selectedVolunteer ? tasksOf(selectedVolunteer.id) : []}
							snoozed={selectedVolunteer ? snoozedOf(selectedVolunteer.id) : []}
						/>
					{:else}
						<TaskOverview
							title="À faire sur les bénévoles"
							items={overviewItems}
							listTitle="Surcharge et invitations"
							sections={[
								{
									family: 'PAUSE',
									title: 'En pause depuis plus de 3 mois, sans date de fin',
									count: data.longPauses.length,
									content: pausesBlock
								}
							]}
							onOpen={openTask}
						>
							{#snippet empty()}
								<p class="text-sm text-muted-foreground">Tout est à jour 🎉</p>
							{/snippet}
						</TaskOverview>
					{/if}
				</div>
			{/snippet}
		</ListDetailLayout>
	</div>
</div>

<NewVolunteerDialog
	bind:open={newVolunteerOpen}
	onCancel={() => {
		newVolunteerOpen = false;
	}}
/>

{#if selectedCandidate}
	<NewVolunteerDialog
		bind:open={editCandidateOpen}
		initialData={editCandidateData}
		invitationId={selectedCandidate.id}
		onSaved={handleCandidateResent}
		onCancel={() => (editCandidateOpen = false)}
	/>
{/if}

<!-- Les bénévoles en pause depuis plus de 3 mois, sans date de fin : leur fiche s'ouvre ici -->
{#snippet pausesBlock()}
	<LongPauseList
		people={data.longPauses}
		onOpen={(id) => {
			openFromLink(id);
			rememberSelection(id);
		}}
	/>
{/snippet}
