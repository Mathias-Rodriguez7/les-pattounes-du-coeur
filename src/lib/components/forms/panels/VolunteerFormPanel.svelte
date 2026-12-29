<script lang="ts">
	import FormInvitationStatus from '#lib/components/invitations/FormInvitationStatus.svelte';
	import { resolve } from '$app/paths';
	import { buttonVariants } from '#lib/components/ui/button/index.js';
	import { isAdminLevel } from '#lib/volunteers/adminRole.ts';
	import SectionNav, { SECTION_SCROLL_MARGIN } from '#lib/components/layout/SectionNav.svelte';
	import PeopleChips from '#lib/components/people/PeopleChips.svelte';
	import FormInProgressButton from '../FormInProgressButton.svelte';
	import RejectFormDialog from '../RejectFormDialog.svelte';
	import FormApplicationSteps from '../FormApplicationSteps.svelte';
	import PersonProfileView from '#lib/components/person/PersonProfileView.svelte';
	import PersonContactView from '#lib/components/person/PersonContactView.svelte';
	import PersonAddressView from '#lib/components/person/PersonAddressView.svelte';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import Icon from '#lib/components/Icon.svelte';
	import { Separator } from '#lib/components/ui/separator/index.js';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { CalendarDays, HandHeart } from '@lucide/svelte';
	import PanelHeader from '#lib/components/panels/PanelHeader.svelte';
	import PanelMetaItem from '#lib/components/panels/PanelMetaItem.svelte';
	import { formatAge } from '#lib/utils/age.ts';
	import SectionCard from '#lib/components/cards/SectionCard.svelte';
	import {
		VOLUNTEER_SECTION_CONFIG,
		VOLUNTEER_AVAILABILITY_LABELS,
		VOLUNTEER_AVAILABILITY_DURATION_LABELS
	} from '#lib/constants/volunteer.ts';
	import type { FormEditData, VolunteerFormData } from '#lib/types/form.ts';
	import { statusColors } from '#lib/constants/forms.ts';
	import { formatDate } from '#lib/utils/date.ts';
	import BooleanIcon from '#lib/components/icons/BooleanIcon.svelte';
	import VolunteerEditFormPanel from './VolunteerEditFormPanel.svelte';
	import NewVolunteerDialog from '#lib/components/volunteers/NewVolunteerDialog.svelte';

	const { form, volunteers = [], isAdmin = false } = $props();

	let isEditing = $state(false);
	let showCreateDialog = $state(false);

	const VolunteerData = $derived(form.data as VolunteerFormData);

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

	let editData = $state<FormEditData<VolunteerFormData> | null>(null);

	const startEditing = () => {
		if (!form) return;

		const volunteerDataCopy = structuredClone(VolunteerData as VolunteerFormData);

		// ✅ Convertir la date de string à Date
		if (typeof volunteerDataCopy.birthDate === 'string') {
			volunteerDataCopy.birthDate = new Date(volunteerDataCopy.birthDate);
		}

		editData = {
			status: form.status,
			email: form.email,
			data: volunteerDataCopy,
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

	// La barre d'ancres : les rubriques de la candidature
	const SECTIONS = [
		{ id: 'form-personne', label: 'Personne' },
		{ id: 'form-profil', label: 'Profil' },
		{ id: 'form-parcours', label: 'Parcours' },
		{ id: 'form-notes', label: 'Notes' }
	];
</script>

{#if form}
	<!-- overflow-clip (et pas hidden) : la barre d'ancres peut rester collée en haut -->
	<Card.Root class="overflow-clip">
		{#if !isEditing}
			<PanelHeader
				title="{VolunteerData.firstName} {VolunteerData.lastName}"
				icon={HandHeart}
				iconClass="bg-violet-100 text-violet-700"
				onEdit={startEditing}
				editLabel="Modifier la candidature"
			>
				{#snippet titleExtra()}
					{#if VolunteerData.birthDate}
						<Badge class="bg-blue-100 text-blue-700"
							>{formatAge(new Date(VolunteerData.birthDate))}</Badge
						>
					{/if}
				{/snippet}
				{#snippet badges()}
					<Badge class={statusColors[form.status]?.color || 'bg-gray-100 text-gray-800'}>
						{statusColors[form.status]?.label}
					</Badge>
					<Badge class="bg-violet-100 text-violet-800">Candidature bénévole</Badge>
				{/snippet}
				{#snippet meta()}
					<PanelMetaItem icon={CalendarDays}>Reçue le {formatDate(form.createdAt)}</PanelMetaItem>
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
				{#snippet primary()}
					<!-- L'invitation est partie : on gère la suite depuis la fiche du candidat -->
					{#if form.invitation}
						<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- resolve() + la query string -->
						<a
							href="{resolve('dashboard/benevole')}?statut=PENDING&id={form.invitation.id}"
							class={buttonVariants({ variant: 'outline' })}
						>
							Voir la candidature
						</a>
					{:else}
						<!-- Pas de suite : un email à la personne, la raison en note (comme pour l'adoption) -->
						{#if form.status === 'PENDING' || form.status === 'IN_PROGRESS'}
							<RejectFormDialog
								formId={form.id}
								requesterName={VolunteerData.firstName}
								kind="volunteer"
							/>
						{/if}
						<Button
							onclick={() => (showCreateDialog = true)}
							disabled={form.status === 'APPROVED' || form.status === 'REJECTED'}
						>
							Créer le bénévole
						</Button>
					{/if}
				{/snippet}
			</PanelHeader>

			<Card.Content class="@container flex flex-col gap-6 text-sm">
				<!-- Où en est la candidature : Reçue → Étudiée → Invitation envoyée → Acceptée -->
				<FormApplicationSteps {form} />
				{#if form.invitation}
					<FormInvitationStatus invitation={form.invitation} />
				{/if}
				<Separator />
				<!-- La barre d'ancres : aller directement à une rubrique -->
				<SectionNav sections={SECTIONS} />

				<section
					id="form-personne"
					class="{SECTION_SCROLL_MARGIN} grid grid-cols-1 gap-4 @lg:grid-cols-2 @2xl:grid-cols-10"
				>
					<PersonProfileView
						firstName={VolunteerData.firstName}
						lastName={VolunteerData.lastName}
						birthDate={VolunteerData.birthDate}
						class="@2xl:col-span-3"
					/>
					<PersonContactView
						phone={VolunteerData.phone}
						firstName={VolunteerData.firstName}
						email={form.email}
						class="@2xl:col-span-3"
					/>
					<PersonAddressView
						address={VolunteerData.address}
						city={VolunteerData.city}
						postalCode={VolunteerData.postalCode}
						district={VolunteerData.district}
						class="@2xl:col-span-4"
					/>
				</section>

				<Separator />

				<!-- 🏆 SECTION EXPÉRIENCE -->
				<section
					id="form-profil"
					class="{SECTION_SCROLL_MARGIN} grid grid-cols-1 gap-4 @lg:grid-cols-2 @2xl:grid-cols-3"
				>
					<!-- 🐾 SECTION ANIMAUX À LA MAISON -->
					<SectionCard
						icon={VOLUNTEER_SECTION_CONFIG.experience.icon}
						title={VOLUNTEER_SECTION_CONFIG.experience.label}
						color={VOLUNTEER_SECTION_CONFIG.experience.color}
					>
						<div class="space-y-2 text-xs">
							<div class="flex items-center justify-between">
								<span class="font-medium text-muted-foreground">Expérience avec des chats</span>
								<BooleanIcon value={VolunteerData.hasCatExperience} />
							</div>

							<div class="flex items-center justify-between">
								<span class="font-medium text-muted-foreground"
									>Expérience avec des associations</span
								>
								<BooleanIcon value={VolunteerData.hasAssociationExperience} />
							</div>

							<div class="flex items-center justify-between">
								<span class="font-medium text-muted-foreground">Expérience de soins</span>
								<BooleanIcon value={VolunteerData.hasMedicalCareExperience} />
							</div>

							<div class="flex items-center justify-between">
								<span class="font-medium text-muted-foreground"
									>Expérience de transport d’animaux</span
								>
								<BooleanIcon value={VolunteerData.hasTransportExperience} />
							</div>
						</div>
					</SectionCard>

					<SectionCard
						icon={VOLUNTEER_SECTION_CONFIG.infos.icon}
						title={VOLUNTEER_SECTION_CONFIG.infos.label}
						color={VOLUNTEER_SECTION_CONFIG.infos.color}
					>
						<div class="space-y-3">
							<div class="flex items-center justify-between">
								<span class="font-medium text-muted-foreground">Voiture</span>
								<BooleanIcon value={VolunteerData.car} />
							</div>
							<div class="flex items-center justify-between">
								<span class="font-medium text-muted-foreground">Disponible en semaine</span>
								<BooleanIcon value={VolunteerData.canHelpWeekdays} />
							</div>
							<div class="flex items-center justify-between">
								<span class="font-medium text-muted-foreground">Disponible le week-end</span>
								<BooleanIcon value={VolunteerData.canHelpWeekends} />
							</div>
							<div class="flex items-center justify-between">
								<span class="font-medium text-muted-foreground">Peut aider en cas d’urgence</span>
								<BooleanIcon value={VolunteerData.canHelpEmergencies} />
							</div>
						</div>
					</SectionCard>

					<SectionCard
						icon={VOLUNTEER_SECTION_CONFIG.availability.icon}
						title={VOLUNTEER_SECTION_CONFIG.availability.label}
						color={VOLUNTEER_SECTION_CONFIG.availability.color}
					>
						<div class="space-y-3">
							<div class="flex items-center justify-between">
								<span class="flex items-center gap-1 text-sm">Implication dans l’association</span>
								<Badge class="h-fit bg-indigo-100 text-xs text-indigo-800">
									{VOLUNTEER_AVAILABILITY_LABELS[VolunteerData.availability]}
								</Badge>
							</div>
							<div class="flex items-center justify-between">
								<span class="flex items-center gap-1 text-sm">Temps de collaboration</span>
								<Badge class="h-fit bg-indigo-100 text-xs text-indigo-800">
									{VOLUNTEER_AVAILABILITY_DURATION_LABELS[VolunteerData.availabilityDuration]}
								</Badge>
							</div>
						</div>
					</SectionCard>
				</section>

				<Separator />

				<div id="form-parcours" class="flex flex-col gap-6 {SECTION_SCROLL_MARGIN}">
					<SectionCard
						icon={VOLUNTEER_SECTION_CONFIG.experience.icon}
						title={VOLUNTEER_SECTION_CONFIG.experience.label}
						color={VOLUNTEER_SECTION_CONFIG.experience.color}
					>
						<div class="grid gap-4">
							{#if !VolunteerData.hasCatExperience && !VolunteerData.hasAssociationExperience && !VolunteerData.hasMedicalCareExperience}
								<p class="text-muted-foreground">—</p>
							{/if}
							{#if VolunteerData.hasCatExperience}
								<div>
									<p class="text-muted-foreground">Expérience avec des chats</p>
									<p class="font-medium">
										{VolunteerData.catExperienceDescription || '—'}
									</p>
								</div>
							{/if}
							{#if VolunteerData.hasAssociationExperience}
								<Separator />
								<div>
									<p class="text-muted-foreground">Expérience avec une association</p>
									<p class="font-medium">
										{VolunteerData.associationExperienceDescription || '—'}
									</p>
								</div>
							{/if}

							{#if VolunteerData.hasMedicalCareExperience}
								<Separator />
								<div>
									<p class="text-muted-foreground">Expérience de soins</p>
									<p class="font-medium">
										{VolunteerData.medicalCareDescription || '—'}
									</p>
								</div>
							{/if}
						</div>
					</SectionCard>

					<SectionCard
						icon={VOLUNTEER_SECTION_CONFIG.capacity.icon}
						title={VOLUNTEER_SECTION_CONFIG.capacity.label}
						color={VOLUNTEER_SECTION_CONFIG.capacity.color}
					>
						<div>
							<p class="mb-2 text-muted-foreground">Compétences</p>
							<p class="font-medium whitespace-pre-line">{VolunteerData.skills || '—'}</p>
						</div>
					</SectionCard>

					<!-- 💬 SECTION MOTIVATION -->
					<SectionCard
						icon={VOLUNTEER_SECTION_CONFIG.motivation.icon}
						title={VOLUNTEER_SECTION_CONFIG.motivation.label}
						color={VOLUNTEER_SECTION_CONFIG.motivation.color}
					>
						<div>
							<p class="mb-2 text-muted-foreground">Motivation</p>
							<p class="font-medium whitespace-pre-line">{VolunteerData.motivation || '—'}</p>
						</div>
					</SectionCard>

					<SectionCard
						icon={VOLUNTEER_SECTION_CONFIG.additionalInformation.icon}
						title={VOLUNTEER_SECTION_CONFIG.additionalInformation.label}
						color={VOLUNTEER_SECTION_CONFIG.additionalInformation.color}
					>
						<div>
							<p class="mb-2 text-muted-foreground">Informations supplémentaires</p>
							<p class="font-medium whitespace-pre-line">
								{VolunteerData.additionalInformation || '—'}
							</p>
						</div>
					</SectionCard>
				</div>

				<Separator />

				<!-- 📝 SECTION NOTES -->
				<div id="form-notes" class={SECTION_SCROLL_MARGIN}>
					<SectionCard
						icon={VOLUNTEER_SECTION_CONFIG.notes.icon}
						title={VOLUNTEER_SECTION_CONFIG.notes.label}
						color={VOLUNTEER_SECTION_CONFIG.notes.color}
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
				<VolunteerEditFormPanel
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
	<NewVolunteerDialog
		bind:open={showCreateDialog}
		onCancel={() => (showCreateDialog = false)}
		initialData={{ ...VolunteerData, email: form.email }}
		formId={form.id}
	/>
{:else}
	<Card.Root class="flex h-full items-center justify-center">
		<Card.Content class="text-center text-muted-foreground">
			<Icon name="fileText" class="mx-auto mb-2 h-8 w-8 opacity-50" />
			<p class="text-sm">Sélectionnez un formulaire pour voir les détails</p>
		</Card.Content>
	</Card.Root>
{/if}
