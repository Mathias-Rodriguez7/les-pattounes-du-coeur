<script lang="ts">
	import FormInvitationStatus from '#lib/components/invitations/FormInvitationStatus.svelte';
	import { resolve } from '$app/paths';
	import { buttonVariants } from '#lib/components/ui/button/index.js';
	import SectionNav, { SECTION_SCROLL_MARGIN } from '#lib/components/layout/SectionNav.svelte';
	import FormInProgressButton from '../FormInProgressButton.svelte';
	import RejectFormDialog from '../RejectFormDialog.svelte';
	import FormApplicationSteps from '../FormApplicationSteps.svelte';
	import HostHouseholdView from '#lib/components/hosts/panel/HostHouseholdView.svelte';
	import PersonProfileView from '#lib/components/person/PersonProfileView.svelte';
	import PersonContactView from '#lib/components/person/PersonContactView.svelte';
	import PersonAddressView from '#lib/components/person/PersonAddressView.svelte';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Badge } from '#lib/components/ui/badge/index.ts';
	import Icon from '#lib/components/Icon.svelte';
	import { Separator } from '#lib/components/ui/separator/index.js';
	import SectionCard from '#lib/components/cards/SectionCard.svelte';
	import type { FormEditData, HostFormData } from '#lib/types/form.ts';
	import { statusColors } from '#lib/constants/forms.ts';
	import { formatDate } from '#lib/utils/date.ts';
	import HostEditFormPanel from './HostEditFormPanel.svelte';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { HOST_SECTION_CONFIG, TYPE_COLORS } from '#lib/constants/host.ts';
	import BooleanIcon from '#lib/components/icons/BooleanIcon.svelte';
	import {
		HOST_BABY_FEEDING,
		HOST_HEAL,
		HOST_OUTDOOR,
		HOST_SOCIALIZE,
		levelColor
	} from '#lib/constants/host.ts';
	import type { Heal, Socialize, BabyFeeding } from '@prisma/client';
	import NewHostDialog from '#lib/components/hosts/NewHostDialog.svelte';
	import AssignVolunteerDialog from '../AssignVolunteerDialog.svelte';
	import FormFollowedBy from '../FormFollowedBy.svelte';
	import PanelHeader from '#lib/components/panels/PanelHeader.svelte';
	import PanelMetaItem from '#lib/components/panels/PanelMetaItem.svelte';
	import { CalendarDays, HouseHeart } from '@lucide/svelte';
	import { formatAge } from '#lib/utils/age.ts';

	const { form, volunteers = [], isAdmin = false } = $props();

	let isEditing = $state(false);
	let showCreateDialog = $state(false);

	const hostData = $derived(form.data as HostFormData);

	let editData = $state<FormEditData<HostFormData> | null>(null);

	const startEditing = () => {
		if (!form) return;

		const hostDataCopy = structuredClone(hostData as HostFormData);

		// ✅ Convertir la date de string à Date
		if (typeof hostDataCopy.birthDate === 'string') {
			hostDataCopy.birthDate = new Date(hostDataCopy.birthDate);
		}

		editData = {
			status: form.status,
			email: form.email,
			data: hostDataCopy,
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
		{ id: 'form-foyer', label: 'Foyer' },
		{ id: 'form-logement', label: 'Logement' },
		{ id: 'form-motivation', label: 'Motivation' },
		{ id: 'form-notes', label: 'Notes' }
	];
</script>

{#if form}
	<!-- overflow-clip (et pas hidden) : la barre d'ancres peut rester collée en haut -->
	<Card.Root class="overflow-clip">
		{#if !isEditing}
			<PanelHeader
				title="{hostData.firstName} {hostData.lastName}"
				icon={HouseHeart}
				iconClass="bg-teal-100 text-teal-700"
				onEdit={startEditing}
				editLabel="Modifier la candidature"
			>
				{#snippet titleExtra()}
					{#if hostData.birthDate}
						<Badge class="bg-blue-100 text-blue-700"
							>{formatAge(new Date(hostData.birthDate))}</Badge
						>
					{/if}
				{/snippet}
				{#snippet badges()}
					<Badge class={statusColors[form.status]?.color || 'bg-gray-100 text-gray-800'}>
						{statusColors[form.status]?.label}
					</Badge>
					<Badge class="bg-teal-100 text-teal-800">Candidature FA</Badge>
					{#if hostData.type}
						<Badge class={TYPE_COLORS[hostData.type]?.color || 'bg-gray-100 text-gray-800'}>
							{TYPE_COLORS[hostData.type]?.label}
						</Badge>
					{/if}
				{/snippet}
				{#snippet meta()}
					<PanelMetaItem icon={CalendarDays}>Reçue le {formatDate(form.createdAt)}</PanelMetaItem>
					<!-- L'admin peut retirer l'assignation (la candidature revient « à confier ») -->
					<FormFollowedBy {form} canUnassign={isAdmin} />
				{/snippet}
				{#snippet actions()}
					<!-- « Je commence » : la demande passe « en cours de traitement » -->
					<FormInProgressButton {form} />
					{#if isAdmin}
						<AssignVolunteerDialog
							formId={form.id}
							currentVolunteerId={form.assignedToId}
							{volunteers}
						/>
					{/if}
				{/snippet}
				{#snippet primary()}
					<!-- L'invitation est partie : on gère la suite depuis la fiche du candidat -->
					{#if form.invitation}
						<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- resolve() + la query string -->
						<a
							href="{resolve('dashboard/famille_d_accueil')}?statut=PENDING&id={form.invitation.id}"
							class={buttonVariants({ variant: 'outline' })}
						>
							Voir la candidature
						</a>
					{:else}
						<!-- Pas de suite : un email à la personne, la raison en note (comme pour l'adoption) -->
						{#if form.status === 'PENDING' || form.status === 'IN_PROGRESS'}
							<RejectFormDialog formId={form.id} requesterName={hostData.firstName} kind="host" />
						{/if}
						<Button
							onclick={() => (showCreateDialog = true)}
							disabled={form.status === 'APPROVED' || form.status === 'REJECTED'}
						>
							Créer une famille d’accueil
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
						firstName={hostData.firstName}
						lastName={hostData.lastName}
						birthDate={hostData.birthDate}
						class="@2xl:col-span-3"
					/>
					<PersonContactView
						phone={hostData.phone}
						firstName={hostData.firstName}
						email={form.email}
						class="@2xl:col-span-3"
					/>
					<PersonAddressView
						address={hostData.address}
						city={hostData.city}
						postalCode={hostData.postalCode}
						district={hostData.district}
						class="@2xl:col-span-4"
					/>
				</section>

				<Separator />

				<!-- 🏆 SECTION EXPÉRIENCE -->
				<section
					id="form-foyer"
					class="{SECTION_SCROLL_MARGIN} grid grid-cols-1 gap-4 @lg:grid-cols-2 @2xl:grid-cols-4"
				>
					<!-- 🏠 SECTION LOGEMENT -->
					<SectionCard
						icon={HOST_SECTION_CONFIG.home.icon}
						title={HOST_SECTION_CONFIG.home.label}
						color={HOST_SECTION_CONFIG.home.color}
					>
						<div class="space-y-2 text-xs">
							<div class="flex items-center justify-between">
								<span class="items-centern flex gap-1 text-sm">Espace</span>
								<Badge class="bg-blue-100 text-xs text-blue-800">{hostData.space} m²</Badge>
							</div>

							<div class="flex items-center justify-between">
								<span class="items-centern flex gap-1 text-sm">Extérieur</span>
								<Badge class={levelColor(HOST_OUTDOOR[hostData.outdoor])}>
									{HOST_OUTDOOR[hostData.outdoor]?.label ?? '—'}
								</Badge>
							</div>
							<div class="flex items-center justify-between">
								<span class="items-centern flex gap-1 text-sm">Voiture</span>
								<BooleanIcon value={hostData.car} />
							</div>
						</div>
					</SectionCard>
					<!-- 🐾 SECTION ANIMAUX À LA MAISON -->
					<SectionCard
						icon={HOST_SECTION_CONFIG.animals.icon}
						title={HOST_SECTION_CONFIG.animals.label}
						color={HOST_SECTION_CONFIG.animals.color}
					>
						<div class="space-y-2 text-xs">
							<div class="flex items-center justify-between border-b border-orange-100 pb-2">
								<span class="font-medium text-muted-foreground">Animaux dans le foyer</span>
								<BooleanIcon value={hostData.hasAnimalsAtHome} />
							</div>

							{#if hostData.hasAnimalsAtHome}
								<div class="space-y-1">
									<div class="flex items-center justify-between">
										<span class="items-centern flex gap-1 text-sm">🐱 Chats</span>
										<Badge variant="outline" class="h-fit text-xs">
											{hostData.numberOfCatsAtHome || 0}
										</Badge>
									</div>
									<div class="flex items-center justify-between">
										<span class="items-centern flex gap-1 text-sm">🐕 Chiens</span>
										<Badge variant="outline" class="h-fit text-xs">
											{hostData.numberOfDogsAtHome || 0}
										</Badge>
									</div>
									{#if hostData.otherAnimalsAtHome}
										<div class="flex items-center justify-between">
											<span class="items-centern flex gap-1 text-sm">🐾 Autres</span>
											<Badge variant="outline" class="h-fit text-xs">
												{hostData.otherAnimalsAtHome}
											</Badge>
										</div>
									{/if}
								</div>
							{/if}
						</div>
					</SectionCard>

					<!-- 👪 COMPOSITION DU FOYER -->
					<HostHouseholdView data={hostData} />

					<SectionCard
						icon={HOST_SECTION_CONFIG.capacity.icon}
						title={HOST_SECTION_CONFIG.capacity.label}
						color={HOST_SECTION_CONFIG.capacity.color}
					>
						<div class="space-y-3">
							<div class="flex items-center justify-between">
								<p class="font-medium text-muted-foreground">Soins</p>
								<Badge
									class="h-fit text-xs {levelColor(HOST_HEAL[hostData.heal as Heal])}"
									title={HOST_HEAL[hostData.heal as Heal]?.label}
								>
									{HOST_HEAL[hostData.heal as Heal]?.short}
								</Badge>
							</div>
							<div class="flex items-center justify-between">
								<p class="font-medium text-muted-foreground">Socialisation</p>
								<Badge
									class="h-fit text-xs {levelColor(
										HOST_SOCIALIZE[hostData.socialize as Socialize]
									)}"
									title={HOST_SOCIALIZE[hostData.socialize as Socialize]?.label}
								>
									{HOST_SOCIALIZE[hostData.socialize as Socialize]?.short}
								</Badge>
							</div>
							<div class="flex items-center justify-between">
								<p class="font-medium text-muted-foreground">Biberonnage</p>
								<Badge
									class="h-fit text-xs {levelColor(
										HOST_BABY_FEEDING[hostData.babyFeeding as BabyFeeding]
									)}"
									title={HOST_BABY_FEEDING[hostData.babyFeeding as BabyFeeding]?.label}
								>
									{HOST_BABY_FEEDING[hostData.babyFeeding as BabyFeeding]?.short}
								</Badge>
							</div>
						</div>
					</SectionCard>

					<!-- 📅 SECTION DISPONIBILITÉ -->
					<SectionCard
						icon={HOST_SECTION_CONFIG.cat.icon}
						title={HOST_SECTION_CONFIG.cat.label}
						color={HOST_SECTION_CONFIG.cat.color}
					>
						<div class="space-y-3">
							<div class="flex items-center justify-between">
								<span class="font-medium text-muted-foreground">Chat adulte</span>
								<Badge class="bg-blue-100 text-xs text-blue-800">
									{hostData.catAdult || '—'}
								</Badge>
							</div>
							<div class="flex items-center justify-between">
								<span class="font-medium text-muted-foreground">Chatte avec portée</span>
								<BooleanIcon value={hostData.kittyAndKitten} />
							</div>

							<div class="flex items-center justify-between">
								<span class="font-medium text-muted-foreground">Chaton</span>
								<Badge class="bg-blue-100 text-xs text-blue-800">
									{hostData.kitten || '—'}
								</Badge>
							</div>
						</div>
					</SectionCard>
				</section>

				<Separator />

				<!-- 💬 SECTION MOTIVATION -->
				<div id="form-logement" class="flex flex-col gap-6 {SECTION_SCROLL_MARGIN}">
					<SectionCard
						icon={HOST_SECTION_CONFIG.homeDescription.icon}
						title={HOST_SECTION_CONFIG.homeDescription.label}
						color={HOST_SECTION_CONFIG.homeDescription.color}
					>
						<div class="grid gap-2">
							<div>
								<p class="mb-2 text-muted-foreground">Description du logement</p>
								<p class="text-xs text-muted-foreground italic">{hostData.homeDescription}</p>
							</div>
							<div>
								<p class="mb-2 text-muted-foreground">Presence</p>
								<p class="text-xs text-muted-foreground italic">{hostData.presence}</p>
							</div>
						</div>
					</SectionCard>

					<Separator />

					<SectionCard
						icon={HOST_SECTION_CONFIG.outsideDescription.icon}
						title={HOST_SECTION_CONFIG.outsideDescription.label}
						color={HOST_SECTION_CONFIG.outsideDescription.color}
					>
						<div>
							{#if hostData.outdoor !== 'NONE' && hostData.outsideDescription}
								<div>
									<p class="text-xs text-muted-foreground">Extérieur</p>
									<p class="text-xs">{hostData.outsideDescription}</p>
								</div>
							{/if}
						</div>
					</SectionCard>
				</div>

				<Separator />

				<!-- 💬 SECTION MOTIVATION -->
				<div id="form-motivation" class={SECTION_SCROLL_MARGIN}>
					<SectionCard
						icon={HOST_SECTION_CONFIG.motivation.icon}
						title={HOST_SECTION_CONFIG.motivation.label}
						color={HOST_SECTION_CONFIG.motivation.color}
					>
						<div class="ml-6 space-y-3">
							<p class="text-xs whitespace-pre-wrap text-muted-foreground italic">
								{hostData.motivation}
							</p>
							{#if hostData.additionalMessage}
								<div class="border-l-2 border-muted-foreground pl-3">
									<p class="mb-1 text-xs text-muted-foreground">Message supplémentaire</p>
									<p class="text-xs text-muted-foreground italic">{hostData.additionalMessage}</p>
								</div>
							{/if}
						</div>
					</SectionCard>
				</div>

				<Separator />

				<!-- 📝 SECTION NOTES -->
				<div id="form-notes" class={SECTION_SCROLL_MARGIN}>
					<SectionCard
						icon={HOST_SECTION_CONFIG.notes.icon}
						title={HOST_SECTION_CONFIG.notes.label}
						color={HOST_SECTION_CONFIG.notes.color}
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
				<HostEditFormPanel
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
	<NewHostDialog
		bind:open={showCreateDialog}
		onCancel={() => (showCreateDialog = false)}
		initialData={{ ...hostData, email: form.email }}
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
