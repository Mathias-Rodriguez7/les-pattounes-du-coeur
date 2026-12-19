<script lang="ts">
	import type { PageData } from './$types';
	import { fade, fly } from '#lib/utils/motion.ts';
	import { Network, Route, Search, Pencil, Check, Plus } from '@lucide/svelte';
	import { Button } from '#lib/components/ui/button/index.ts';
	import OrgBureauDialog from '#lib/components/organigramme/OrgBureauDialog.svelte';
	import OrgPoleDialog from '#lib/components/organigramme/OrgPoleDialog.svelte';
	import OrgDutyDialog from '#lib/components/organigramme/OrgDutyDialog.svelte';
	import { DEFAULT_FONCTION, type OrgDuty, type OrgPole } from '#lib/organigramme/build.ts';
	import { Input } from '#lib/components/ui/input/index.ts';
	import PageHeader from '#lib/components/layout/PageHeader.svelte';
	import SegmentedTabs from '#lib/components/tabs/SegmentedTabs.svelte';
	import OrgTree from '#lib/components/organigramme/OrgTree.svelte';
	import OrgFlow from '#lib/components/organigramme/OrgFlow.svelte';
	import OrgPersonDialog from '#lib/components/organigramme/OrgPersonDialog.svelte';
	import type { OrgPerson } from '#lib/organigramme/build.ts';
	import { urlFilter, syncFiltersToUrl } from '#lib/navigation/urlFilters.svelte.ts';

	let { data }: { data: PageData } = $props();

	// ===== ONGLETS (gardés dans l'adresse : ?vue=fonctionnement) =====
	type View = 'organigramme' | 'fonctionnement';
	let view = $state<View>(urlFilter('vue', 'organigramme') as View);
	syncFiltersToUrl(() => ({ vue: view }), { vue: 'organigramme' });
	const tabs = [
		{ key: 'organigramme' as const, label: 'Organigramme', icon: Network },
		{ key: 'fonctionnement' as const, label: 'Fonctionnement', icon: Route }
	];

	// ===== RECHERCHE (organigramme) =====
	let query = $state('');
	const normalize = (text: string) =>
		text
			.normalize('NFD')
			.replace(/\p{Diacritic}/gu, '')
			.toLowerCase();
	const q = $derived(normalize(query.trim()));
	const matches = (person: OrgPerson) => !q || normalize(person.name).includes(q);

	// ===== FICHE D'UNE PERSONNE =====
	let picked = $state<OrgPerson | null>(null);
	let pickedOpen = $state(false);
	function pick(person: OrgPerson) {
		picked = person;
		pickedOpen = true;
	}

	// ===== MODIFICATION (admin) =====
	let editing = $state(false);
	let bureauOpen = $state(false);
	let poleOpen = $state(false);
	let editedPole = $state<OrgPole | null>(null);
	function editPole(pole: OrgPole | null) {
		editedPole = pole;
		poleOpen = true;
	}
	type Section = 'ENTRY' | 'STEP' | 'SUPPORT';
	let dutyOpen = $state(false);
	let dutySection = $state<Section>('STEP');
	let editedDuty = $state<OrgDuty | null>(null);
	function editDuty(section: Section, duty: OrgDuty | null) {
		dutySection = section;
		editedDuty = duty;
		dutyOpen = true;
	}
	// Les fonctions déjà utilisées dans les pôles : proposées en saisie
	const fonctions = $derived(
		[
			...new Set(
				data.org.poles.flatMap((pole) => pole.members.map((m) => m.fonction).filter(Boolean))
			)
		].filter((f): f is string => !!f && f !== DEFAULT_FONCTION)
	);
</script>

<svelte:head>
	<title>Organigramme – Les Pattounes du Cœur</title>
</svelte:head>

<div in:fade={{ duration: 200 }}>
	<div in:fly={{ y: 20, duration: 300 }} class="flex flex-col gap-4 p-4 sm:gap-6 sm:p-6 lg:p-10">
		<PageHeader
			title="Organigramme"
			subtitle="Qui fait quoi dans l’association, et comment un chat est pris en charge"
		>
			{#snippet actions()}
				{#if data.isAdmin}
					<div class="flex flex-wrap gap-2">
						{#if editing && view === 'organigramme'}
							<Button variant="outline" class="rounded-2xl" onclick={() => editPole(null)}>
								<Plus class="size-4" /> Nouveau pôle
							</Button>
						{/if}
						<Button
							variant={editing ? 'default' : 'outline'}
							class="rounded-2xl"
							aria-pressed={editing}
							onclick={() => (editing = !editing)}
						>
							{#if editing}<Check class="size-4" /> Terminer{:else}<Pencil class="size-4" />
								Modifier{/if}
						</Button>
					</div>
				{/if}
			{/snippet}
		</PageHeader>

		<div class="flex flex-wrap items-center justify-between gap-3">
			<SegmentedTabs label="Vue" bind:value={view} {tabs} />
			{#if view === 'organigramme'}
				<div class="relative w-full sm:w-64">
					<Search
						class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
					/>
					<Input
						type="search"
						bind:value={query}
						placeholder="Rechercher une bénévole"
						aria-label="Rechercher une bénévole dans l’organigramme"
						class="pl-9"
					/>
				</div>
			{/if}
		</div>

		{#if view === 'organigramme'}
			<OrgTree
				org={data.org}
				{matches}
				searching={!!q}
				onPick={pick}
				{editing}
				onEditBureau={data.canEditBureau ? () => (bureauOpen = true) : undefined}
				onEditPole={editPole}
			/>
		{:else}
			<OrgFlow duties={data.org.duties} onPick={pick} {editing} onEdit={editDuty} />
		{/if}
	</div>
</div>

<OrgPersonDialog person={picked} bind:open={pickedOpen} />

{#if data.canEditBureau}
	<OrgBureauDialog bind:open={bureauOpen} bureau={data.org.bureau} choices={data.choices} />
	<OrgPoleDialog bind:open={poleOpen} pole={editedPole} choices={data.choices} {fonctions} />
	<OrgDutyDialog
		bind:open={dutyOpen}
		section={dutySection}
		duty={editedDuty}
		poles={data.org.poles}
		steps={data.org.duties.STEP}
		choices={data.choices}
	/>
{/if}
