<script lang="ts">
	import { urlFilter, syncFiltersToUrl } from '#lib/navigation/urlFilters.svelte.ts';
	import { filterChips } from '#lib/tables/filterChips.ts';
	import ListDetailLayout from '#lib/components/layout/ListDetailLayout.svelte';
	import { desktop } from '#lib/utils/media.svelte.ts';
	import StatCards from '#lib/components/cards/StatCards.svelte';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import SelectField from '#lib/components/fields/SelectField.svelte';
	import SegmentedTabs from '#lib/components/tabs/SegmentedTabs.svelte';
	import { List, UserRound } from '@lucide/svelte';
	import { goto } from '$app/navigation';
	import FormRow from '#lib/components/forms/FormRow.svelte';
	import FormPanel from '#lib/components/forms/FormPanel.svelte';
	import {
		FORM_TYPE_OPTIONS,
		FORM_STATUS_OPTIONS,
		OPEN_FORM_STATUSES
	} from '#lib/constants/forms.js';
	import type { FormStatus } from '@prisma/client';

	// Le filtre par défaut : les demandes encore à traiter (en attente OU en cours)
	const OPEN = 'OPEN';
	const statusOptions = [{ value: OPEN, label: 'À traiter' }, ...FORM_STATUS_OPTIONS];
	import { fade, fly } from '#lib/utils/motion.ts';
	import TableToolbar from '#lib/components/tables/TableToolbar.svelte';
	import { resolve } from '$app/paths';
	import { untrack } from 'svelte';
	import { toast } from 'svelte-sonner';
	import {
		linkedId,
		rememberSelection,
		scrollToRow,
		currentUrl
	} from '#lib/navigation/entityLink.ts';
	import TaskOverview, { type OverviewItem } from '#lib/components/tasks/TaskOverview.svelte';
	import PanelCloseButton from '#lib/components/layout/PanelCloseButton.svelte';
	import { taskHref } from '#lib/navigation/taskHref.ts';
	import type { Task } from '#lib/tasks/tasks.ts';

	const { data } = $props();

	let forms = $derived(data.forms);

	let selectedFormId = $state<string | null>(null);
	let selectedForm = $derived(forms.find((f) => f.id === selectedFormId) ?? null);

	let mobilePanelOpen = $state(false);

	// La demande sélectionnée a disparu (traitée, ou hors du filtre) : on ferme le détail
	$effect(() => {
		if (selectedFormId && !selectedForm) {
			selectedFormId = null;
			mobilePanelOpen = false;
		}
	});

	const selectedFormTitle = $derived(selectedForm?.email ?? 'Détail du formulaire');

	let searchQuery = $state('');

	// ==========================================
	// Filtres Select (valeur '' = pas de filtre)
	// ==========================================
	// Valeurs de DÉPART lues dans l'adresse, puis gardées à jour dedans (syncFiltersToUrl)
	let typeFilter = $state(urlFilter('type'));
	let statusFilter = $state<string>(urlFilter('status', OPEN));
	// Admin : les demandes que personne ne suit encore (ni référente, ni admin qui la suit)
	let assignFilter = $state(urlFilter('assignation'));
	const ASSIGN_OPTIONS = [
		{ value: 'NONE', label: 'Non assignés' },
		{ value: 'ASSIGNED', label: 'Assignés' }
	];
	const isAssigned = (form: { assignedToId: string | null; assignees: unknown[] }) =>
		!!form.assignedToId || form.assignees.length > 0;

	// ==========================================
	// Portée : « Mes formulaires » ou « Tous » (admin : tout, les autres : les demandes libres à personne)
	// Le changement passe par l'URL, le serveur recalcule la liste.
	// Aucun filtre n'est imposé : chacune utilise les filtres pour affiner.
	// ==========================================
	const showAll = $derived(data.scope === 'all');
	const scopeTitle = $derived(!showAll ? 'Mes formulaires' : 'Tous les formulaires');

	// Les onglets : « Mes formulaires » / « Tous les formulaires », pour toutes. Dans « Tous »,
	// l'admin voit tout ; les autres, les demandes d'adoption libres que personne ne suit
	const tabs = $derived([
		{ key: 'mine' as const, label: 'Mes formulaires', shortLabel: 'Les miens', icon: UserRound },
		{
			key: 'all' as const,
			// Le même nom pour toutes ; une bénévole (non admin) y voit les adoptions libres à attribuer
			label: 'Tous les formulaires',
			shortLabel: 'Tous',
			icon: List
		}
	]);

	function setScope(checked: boolean) {
		selectedFormId = null;
		// SK3 : page.url est en lecture seule → on travaille sur une COPIE modifiable
		// L'adresse affichée (filtres compris : goto shallow)
		const url = new URL(currentUrl().href);
		// Une autre liste : la demande ouverte n'y est peut-être pas
		url.searchParams.delete('id');
		if (checked) {
			url.searchParams.set('scope', 'all');
		} else {
			url.searchParams.delete('scope');
		}
		// resolve() vérifie le chemin de la route, mais n'accepte pas de « ?query » :
		// la règle ESLint ne reconnaît donc pas ce goto. On la désactive pour CETTE ligne.
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		goto(`${resolve('dashboard/forms')}${url.search}`, { reset: false }); // SK3 : remplace keepFocus + noScroll
	}

	// ==========================================
	// Stats (venant du serveur, cohérentes avec la portée)
	// ==========================================
	const statCards = $derived([
		{
			label: scopeTitle,
			value: data.stats.totalForms,
			icon: 'file',
			theme: 'cats'
		},
		{
			label: 'En attente',
			value: data.stats.pendingForms,
			icon: 'clock',
			theme: 'pending'
		},
		{
			label: 'Approuvés',
			value: data.stats.approvedForms,
			icon: 'CircleCheck',
			theme: 'fa'
		},
		{
			label: 'Rejetés',
			value: data.stats.rejectedForms,
			icon: 'CircleX',
			theme: 'stop'
		}
	]);

	// ==========================================
	// Filtres client : type → status → recherche
	// (le scope est déjà appliqué par le serveur)
	// ==========================================
	const filteredForms = $derived.by(() => {
		let filtered = forms;

		if (typeFilter) {
			filtered = filtered.filter((f) => f.type === typeFilter);
		}

		if (assignFilter && data.isAdmin) {
			filtered = filtered.filter((f) => isAssigned(f) === (assignFilter === 'ASSIGNED'));
		}

		if (statusFilter === OPEN) {
			filtered = filtered.filter((f) => OPEN_FORM_STATUSES.includes(f.status as FormStatus));
		} else if (statusFilter) {
			filtered = filtered.filter((f) => f.status === statusFilter);
		}

		const query = searchQuery.trim().toLowerCase();
		if (query) {
			filtered = filtered.filter((f) => {
				const name = `${f.email ?? ''}`.toLowerCase();
				return name.includes(query) || f.id.toLowerCase().includes(query);
			});
		}

		return filtered;
	});

	const hasActiveFilters = $derived(
		!!typeFilter || !!statusFilter || !!assignFilter || !!searchQuery.trim()
	);

	const handleSelectForm = (formId: string) => {
		selectedFormId = formId;
		// Gardée dans l'adresse : le bouton « Retour » la rouvrira
		rememberSelection(formId);
		if (!desktop.current) mobilePanelOpen = true;
	};

	// Arrivée par un lien (?id=…, ex : une tâche du dashboard) : on ouvre la demande
	$effect(() => {
		const id = linkedId();
		if (id && id !== untrack(() => selectedFormId)) untrack(() => openFromLink(id));
	});

	function openFromLink(id: string) {
		const form = forms.find((f) => f.id === id);
		if (!form) {
			toast.error('Cette demande n’est plus dans la liste.');
			return;
		}
		// Cachée par un filtre (type, statut, recherche) : on les règle sur elle
		if (!filteredForms.some((f) => f.id === id)) {
			typeFilter = '';
			statusFilter = form.status;
			assignFilter = '';
			searchQuery = '';
		}
		selectedFormId = id;
		if (!desktop.current) mobilePanelOpen = true;
		scrollToRow(id);
	}

	// ===== LA VUE D'ENSEMBLE : ce qu'il y a à faire (quand aucune demande n'est choisie) =====
	// À côté du nom, le type de la demande (la règle de la tâche le dit) : « Marc B. · Bénévole »
	const FORM_KIND: Partial<Record<Task['rule'], string>> = {
		F4: 'FA',
		F1: 'FA',
		B1: 'Bénévole',
		A3: 'Adoption'
	};
	const overviewItems = $derived<OverviewItem[]>(
		data.overviewTasks.map((task) => ({
			task,
			name: task.short,
			sub: FORM_KIND[task.rule] ? `· ${FORM_KIND[task.rule]}` : null
		}))
	);

	// La demande est dans la liste : elle s'ouvre ici ; sinon (« Toutes les demandes ») on y va
	function openTask(task: Task) {
		if (forms.some((form) => form.id === task.link.id)) {
			openFromLink(task.link.id);
			rememberSelection(task.link.id);
		} else {
			goto(taskHref(task.link, data.isAdmin, task.rule));
		}
	}

	// La croix du panneau : retour à la vue d'ensemble
	function closePanel() {
		selectedFormId = null;
		mobilePanelOpen = false;
		rememberSelection(null);
	}

	function clearFilters() {
		typeFilter = '';
		statusFilter = OPEN;
		assignFilter = '';
		searchQuery = '';
	}

	// ===== FILTRES DANS L'ADRESSE ET PUCES DES FILTRES ACTIFS =====
	// Un rechargement garde les filtres, et le lien d'une liste filtrée peut s'envoyer
	syncFiltersToUrl(() => ({ type: typeFilter, status: statusFilter, assignation: assignFilter }), {
		status: OPEN
	});
	const chips = $derived(
		filterChips([
			{
				name: 'Type',
				value: typeFilter,
				options: FORM_TYPE_OPTIONS,
				clear: () => (typeFilter = '')
			},
			{
				name: 'Statut',
				value: statusFilter,
				options: statusOptions,
				clear: () => (statusFilter = '')
			},
			{
				name: 'Assignation',
				value: data.isAdmin ? assignFilter : '',
				options: ASSIGN_OPTIONS,
				clear: () => (assignFilter = '')
			}
		])
	);
</script>

<svelte:head>
	<title>Formulaires – Les Pattounes du Cœur</title>
</svelte:head>

<div in:fade={{ duration: 200 }}>
	<!-- Le titre de la page, pour les lecteurs d'écran et les moteurs de recherche -->
	<h1 class="sr-only">Formulaires</h1>
	<div in:fly={{ y: 20, duration: 300 }} class="flex flex-col gap-4 p-4 sm:gap-6 sm:p-6 lg:p-10">
		<!-- Bandeau stats : 2 × 2 sur téléphone, 4 sur une ligne à partir de la tablette -->
		<StatCards cards={statCards} class="grid-cols-2 sm:grid-cols-4" />

		<!-- Tableau + Panel détail -->
		<ListDetailLayout bind:open={mobilePanelOpen} title={selectedFormTitle}>
			{#snippet list()}
				<!-- Tableau -->
				<Card.Root class="flex min-w-0 flex-col lg:col-span-2">
					<Card.Header class="flex shrink-0 flex-row flex-wrap items-center justify-between gap-2">
						<!-- Les onglets font office de titre (comme les pages Chats et SOS) ; le titre reste
						     pour les lecteurs d'écran -->
						<Card.Title class="sr-only" as="h2">{scopeTitle}</Card.Title>
						<div class="min-w-0 overflow-x-auto">
							<SegmentedTabs
								label="Formulaires affichés"
								value={showAll ? 'all' : 'mine'}
								onChange={(key) => setScope(key === 'all')}
								{tabs}
								compact
							/>
						</div>
					</Card.Header>

					<Card.Content>
						<!-- Barre de filtres -->
						<TableToolbar
							bind:search={searchQuery}
							searchPlaceholder="Chercher un formulaire…"
							searchLabel="Chercher un formulaire par e-mail"
							onReset={clearFilters}
							{chips}
						>
							{#snippet filters()}
								<!-- Type -->
								<SelectField
									id="form-type-filter"
									label=""
									options={FORM_TYPE_OPTIONS}
									bind:value={typeFilter}
									placeholder="Type"
									class="w-full sm:w-40"
								/>

								<!-- Status -->
								<SelectField
									id="form-status-filter"
									label=""
									options={statusOptions}
									bind:value={statusFilter}
									placeholder="Statut"
									class="w-full sm:w-44"
								/>

								<!-- Assignation (admin) : retrouver les demandes que personne ne suit -->
								{#if data.isAdmin}
									<SelectField
										id="form-assign-filter"
										label=""
										options={ASSIGN_OPTIONS}
										bind:value={assignFilter}
										placeholder="Assignation"
										class="w-full sm:w-44"
									/>
								{/if}
							{/snippet}
						</TableToolbar>

						<!-- PC : hauteur fixe et défilement interne | Téléphone : la liste suit la page -->
						<div
							class="@container mt-2 overflow-x-auto rounded-md lg:h-[calc(120vh-24rem)] lg:min-h-80 lg:overflow-y-auto"
						>
							<Table.Root containerClass="overflow-visible">
								<Table.Header
									class="sticky top-0 z-10 bg-background shadow-[0_1px_0_0_var(--border)]"
								>
									<Table.Row>
										<Table.Head>Demande</Table.Head>
										<Table.Head class="w-px">Statut</Table.Head>
										<Table.Head class="hidden @lg:table-cell">Suivie par</Table.Head>
										<Table.Head class="hidden w-px pr-3 @md:table-cell">Date</Table.Head>
									</Table.Row>
								</Table.Header>
								<Table.Body>
									{#each filteredForms as form (form.id)}
										<FormRow
											{form}
											onclick={() => handleSelectForm(form.id)}
											isSelected={selectedFormId === form.id}
										/>
									{:else}
										<Table.Row>
											<Table.Cell colspan={5} class="py-8 text-center text-gray-500">
												{#if searchQuery}
													Aucun formulaire trouvé pour "{searchQuery}"
												{:else if hasActiveFilters}
													Aucun formulaire ne correspond aux filtres
												{:else}
													Aucun formulaire
												{/if}
											</Table.Cell>
										</Table.Row>
									{/each}
								</Table.Body>
							</Table.Root>
						</div>
					</Card.Content>
				</Card.Root>
			{/snippet}

			{#snippet detail()}
				{#if selectedForm}
					<div class="relative h-full">
						<PanelCloseButton onclick={closePanel} />
						<FormPanel
							cats={data.cats}
							form={selectedForm}
							volunteers={data.volunteers}
							isAdmin={data.isAdmin}
							currentUserId={data.userId}
						/>
					</div>
				{:else}
					<TaskOverview title="À faire sur les demandes" items={overviewItems} onOpen={openTask}>
						{#snippet empty()}
							<p class="text-sm text-muted-foreground">
								Aucune demande en attente de votre côté 🎉
							</p>
						{/snippet}
					</TaskOverview>
				{/if}
			{/snippet}
		</ListDetailLayout>
	</div>
</div>
