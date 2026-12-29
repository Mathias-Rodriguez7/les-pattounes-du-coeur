<script lang="ts">
	import { isAdminLevel } from '#lib/volunteers/adminRole.ts';
	import SectionNav, { SECTION_SCROLL_MARGIN } from '#lib/components/layout/SectionNav.svelte';
	import PeopleChips from '#lib/components/people/PeopleChips.svelte';
	import FormInProgressButton from '../FormInProgressButton.svelte';
	import PersonContactView from '#lib/components/person/PersonContactView.svelte';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import Icon from '#lib/components/Icon.svelte';
	import { Separator } from '#lib/components/ui/separator/index.js';
	import { Building2, CalendarDays, Handshake } from '@lucide/svelte';
	import PanelHeader from '#lib/components/panels/PanelHeader.svelte';
	import PanelMetaItem from '#lib/components/panels/PanelMetaItem.svelte';
	import SectionCard from '#lib/components/cards/SectionCard.svelte';
	import { COLAB_SECTION_CONFIG } from '#lib/constants/colab.ts';
	import type { FormEditData, CollabFormData } from '#lib/types/form.ts';
	import { statusColors } from '#lib/constants/forms.ts';
	import { formatDate } from '#lib/utils/date.ts';
	import ColabEditFormPanel from './ColabEditFormPanel.svelte';

	const { form, volunteers = [], isAdmin = false } = $props();

	let isEditing = $state(false);

	const colabData = $derived(form.data as CollabFormData);

	// Les admins qui suivent la candidature, et celles qu'on peut ajouter
	const assignees = $derived(
		(form.assignees ?? []).map(
			(a: { volunteer: { id: string; profil: { firstName: string; lastName: string } } }) => ({
				id: a.volunteer.id,
				name: `${a.volunteer.profil.firstName} ${a.volunteer.profil.lastName}`
			})
		)
	);
	const admins = $derived(
		(volunteers as { id: string; role?: string; profil: { firstName: string; lastName: string } }[])
			.filter((v) => isAdminLevel(v.role))
			.map((v) => ({ id: v.id, name: `${v.profil.firstName} ${v.profil.lastName}` }))
	);

	let editData = $state<FormEditData<CollabFormData> | null>(null);

	const startEditing = () => {
		if (!form) return;

		const colabDataCopy = structuredClone(colabData as CollabFormData);

		editData = {
			status: form.status,
			email: form.email,
			data: colabDataCopy,
			notes: form.notes || ''
		};

		isEditing = true;
	};

	const handleSuccessfulSave = () => {
		if (!form) return;
		isEditing = false;
	};

	const handleCancelEdit = () => {
		isEditing = false;
	};

	// La barre d'ancres : les rubriques de la demande
	const SECTIONS = [
		{ id: 'form-contact', label: 'Contact' },
		{ id: 'form-projet', label: 'Projet' },
		{ id: 'form-notes', label: 'Notes' }
	];
</script>

{#if form}
	<!-- overflow-clip (et pas hidden) : la barre d'ancres peut rester collée en haut -->
	<Card.Root class="overflow-clip">
		{#if !isEditing}
			<PanelHeader
				title="{colabData.firstName} {colabData.lastName}"
				icon={Handshake}
				iconClass="bg-amber-100 text-amber-700"
				onEdit={startEditing}
				editLabel="Modifier la candidature"
				hasActions={form.status === 'PENDING'}
			>
				{#snippet badges()}
					<Badge class={statusColors[form.status]?.color || 'bg-gray-100 text-gray-800'}>
						{statusColors[form.status]?.label}
					</Badge>
					<Badge class="bg-amber-100 text-amber-800">Collaboration</Badge>
				{/snippet}
				{#snippet meta()}
					<PanelMetaItem icon={CalendarDays}>Reçue le {formatDate(form.createdAt)}</PanelMetaItem>
					{#if colabData.companyName}
						<PanelMetaItem icon={Building2}>{colabData.companyName}</PanelMetaItem>
					{/if}
					<!-- Les admins qui suivent la candidature (plusieurs possibles) -->
					<span class="inline-flex flex-wrap items-center gap-1.5">
						Suivie par
						<PeopleChips
							people={assignees}
							choices={admins}
							idName="formId"
							id={form.id}
							addAction="?/addFormAssignee"
							removeAction="?/removeFormAssignee"
							addLabel="Ajouter une admin"
							canAdd={isAdmin}
							canRemove={() => isAdmin}
							empty="Toutes les admins"
						/>
					</span>
				{/snippet}
				{#snippet actions()}
					<!-- « Je commence » : la demande passe « en cours de traitement » -->
					<FormInProgressButton {form} />
				{/snippet}
			</PanelHeader>

			<Card.Content class="@container flex flex-col gap-6 text-sm">
				<Separator />
				<!-- La barre d'ancres : aller directement à une rubrique -->
				<SectionNav sections={SECTIONS} />

				<section
					id="form-contact"
					class="{SECTION_SCROLL_MARGIN} grid grid-cols-1 gap-4 @lg:grid-cols-2 @2xl:grid-cols-10"
				>
					<!-- 👤 SECTION IDENTITÉ -->
					<SectionCard
						icon={COLAB_SECTION_CONFIG.profile.icon}
						title={COLAB_SECTION_CONFIG.profile.label}
						color={COLAB_SECTION_CONFIG.profile.color}
						class="@2xl:col-span-5"
					>
						<div class="ml-6 grid grid-cols-2 gap-4">
							<div>
								<p class="text-muted-foreground">Prénom</p>
								<p class="font-medium">{colabData.firstName || '—'}</p>
							</div>
							<div>
								<p class="text-muted-foreground">Nom</p>
								<p class="font-medium">{colabData.lastName || '—'}</p>
							</div>
							<div class="col-span-2">
								<p class="text-muted-foreground">Entreprise</p>
								<p class="font-medium">{colabData.companyName || '—'}</p>
							</div>
						</div>
					</SectionCard>

					<PersonContactView
						phone={colabData.phone}
						firstName={colabData.firstName}
						email={form.email}
						class="@2xl:col-span-5"
					/>
				</section>

				<Separator />

				<!-- 🤝 SECTION PARTENARIAT -->
				<div id="form-projet" class="flex flex-col gap-6 {SECTION_SCROLL_MARGIN}">
					<SectionCard
						icon={COLAB_SECTION_CONFIG.presentation.icon}
						title={COLAB_SECTION_CONFIG.presentation.label}
						color={COLAB_SECTION_CONFIG.presentation.color}
					>
						<div>
							<p class="font-medium whitespace-pre-line">{colabData.presentation}</p>
						</div>
					</SectionCard>

					<SectionCard
						icon={COLAB_SECTION_CONFIG.partnership.icon}
						title={COLAB_SECTION_CONFIG.partnership.label}
						color={COLAB_SECTION_CONFIG.partnership.color}
					>
						<div>
							<p class="font-medium whitespace-pre-line">{colabData.partnershipProposal}</p>
						</div>
					</SectionCard>
				</div>

				<Separator />

				<!-- 📝 SECTION NOTES -->
				<div id="form-notes" class={SECTION_SCROLL_MARGIN}>
					<SectionCard
						icon={COLAB_SECTION_CONFIG.notes.icon}
						title={COLAB_SECTION_CONFIG.notes.label}
						color={COLAB_SECTION_CONFIG.notes.color}
					>
						<div class="ml-6 space-y-3">
							<p class="font-medium">{form.notes || '—'}</p>
						</div>
					</SectionCard>
				</div>
			</Card.Content>
		{:else}
			<Card.Content class="space-y-6 overflow-y-auto">
				<!-- ===== ÉDITION ===== -->
				<ColabEditFormPanel
					bind:editData
					formId={form.id}
					{isAdmin}
					isBlacklisted={!!form.blacklist}
					onSuccess={handleSuccessfulSave}
					onCancel={handleCancelEdit}
				/>
			</Card.Content>
		{/if}
	</Card.Root>
{:else}
	<Card.Root class="flex h-full items-center justify-center">
		<Card.Content class="text-center text-muted-foreground">
			<Icon name="fileText" class="mx-auto mb-2 h-8 w-8 opacity-50" />
			<p class="text-sm">Sélectionnez un formulaire pour voir les détails</p>
		</Card.Content>
	</Card.Root>
{/if}
