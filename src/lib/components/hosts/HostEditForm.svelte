<script lang="ts">
	import HostHouseholdFields from '#lib/components/hosts/fields/HostHouseholdFields.svelte';
	import PersonProfileFields from '#lib/components/person/PersonProfileFields.svelte';
	import PersonContactFields from '#lib/components/person/PersonContactFields.svelte';
	import PersonAddressFields from '#lib/components/person/PersonAddressFields.svelte';
	import { firstMessages } from '#lib/utils/zodErrors.ts';
	import HostAnimalsFields from '#lib/components/hosts/fields/HostAnimalsFields.svelte';
	import HostHomeFields from '#lib/components/hosts/fields/HostHomeFields.svelte';
	import HostCapacityFields from '#lib/components/hosts/fields/HostCapacityFields.svelte';
	import HostCatTypeFields from '#lib/components/hosts/fields/HostCatTypeFields.svelte';
	import HostDescriptionFields from '#lib/components/hosts/fields/HostDescriptionFields.svelte';
	import { enhance, type SubmitFunction } from '$app/forms';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Separator } from '#lib/components/ui/separator/index.js';
	import { toast } from 'svelte-sonner';
	import { X } from '@lucide/svelte';
	import SelectField from '../fields/SelectField.svelte';
	import SwitchField from '../fields/SwitchField.svelte';
	import TextareaField from '../fields/TextareaField.svelte';
	import SaveCancelButtons from '../buttons/SaveCancelButtons.svelte';
	import DeleteButton from '../buttons/DeleteButton.svelte';
	import BlacklistAddDialog from '#lib/components/blacklist/BlacklistAddDialog.svelte';
	import {
		HOST_ACTIF_OPTIONS,
		HOST_TYPE_OPTIONS,
		HOST_SECTION_CONFIG
	} from '#lib/constants/host.ts';
	import type { HostEditData } from '#lib/types/host.ts';
	import SectionCard from '../cards/SectionCard.svelte';
	import DateRangePicker from '../fields/DateRangePicker.svelte';

	let {
		editData = $bindable<HostEditData>(),
		hostId = '',
		profileId = '',
		/** Déjà blacklisté : le bouton « Blacklister » est masqué */
		isBlacklisted = false,
		/** Coordonnées provisoires (reprise des Sheets) : ces champs peuvent rester vides */
		missingContact = [] as ('phone' | 'email')[],
		onSuccess,
		onCancel
	} = $props();

	let isSaving = $state(false);
	let isDeleting = $state(false);

	// Erreurs renvoyées par le serveur (format Zod : { champ: ['message'] })
	let serverErrors = $state<Record<string, string[] | undefined>>({});

	const handleUpdateEnhance: SubmitFunction = () => {
		isSaving = true;
		serverErrors = {};

		return async ({ result, update }) => {
			if (result.type === 'success') {
				toast.success('Famille d’accueil mise à jour');
				await update();
				onSuccess?.();
			} else if (result.type === 'failure') {
				serverErrors = (result.data?.errors as Record<string, string[] | undefined>) ?? {};
				toast.error((result.data?.error as string) || 'Erreur lors de la mise à jour');
				await update({ reset: false });
			}
			isSaving = false;
		};
	};

	const handleCancelClick = () => onCancel?.();

	const handleDeleted = () => {
		isDeleting = false;
		onSuccess?.();
	};

	const handleBlacklisted = () => onSuccess?.();

	const handleBreakDateRangeSelect = (dates: { start: Date; end: Date }) => {
		editData.breakStartDate = dates.start;
		editData.breakEndDate = dates.end;
	};

	const showBreakDateRange = $derived(editData.actif === 'BREAK');
	import RequiredLegend from '#lib/components/fields/RequiredLegend.svelte';
</script>

<form method="POST" action="?/updateHost" use:enhance={handleUpdateEnhance} class="space-y-6">
	<RequiredLegend />
	<input type="hidden" name="hostId" value={hostId} />

	<div class="flex items-center justify-between gap-2">
		<h2 class="min-w-0 truncate text-lg font-semibold">
			Éditer la FA : {editData.firstName || 'Sans nom'}
			{editData.lastName || 'Sans nom'}
		</h2>

		<Button
			variant="ghost"
			size="icon"
			class="shrink-0"
			onclick={handleCancelClick}
			aria-label="Annuler la modification"
		>
			<X class="h-5 w-5" />
		</Button>
	</div>

	<!-- SECTION 1 : Statuts + Profil -->
	<section class="grid grid-cols-1 gap-4 sm:grid-cols-2">
		<SectionCard
			icon={HOST_SECTION_CONFIG.statuts.icon}
			title={HOST_SECTION_CONFIG.statuts.label}
			color={HOST_SECTION_CONFIG.statuts.color}
		>
			<div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
				<SelectField
					id="actif"
					name="actif"
					label="Statut activité"
					bind:value={editData.actif}
					options={HOST_ACTIF_OPTIONS}
					size="sm"
					required
				/>

				<SelectField
					id="type"
					name="type"
					label="Type d’accueil"
					bind:value={editData.type}
					options={HOST_TYPE_OPTIONS}
					size="sm"
					required
				/>

				{#if showBreakDateRange}
					<div class="sm:col-span-2">
						<DateRangePicker
							startValue={editData.breakStart}
							endValue={editData.breakEnd}
							startName="breakStart"
							endName="breakEnd"
							label="Période de congé"
							onSelect={handleBreakDateRangeSelect}
						/>
					</div>
				{/if}

				<SwitchField
					id="isAvailable"
					name="isAvailable"
					label="Disponibilité"
					checked={editData.isAvailable ?? false}
					checkedLabel="✓ Disponible"
					uncheckedLabel="✗ Indisponible"
					onChange={(value) => (editData.isAvailable = value)}
				/>
			</div>
		</SectionCard>

		<PersonProfileFields
			bind:firstName={editData.firstName}
			bind:lastName={editData.lastName}
			bind:birthDate={editData.birthDate}
			errors={firstMessages(serverErrors)}
		/>
	</section>

	<Separator />

	<!-- Adresse + Contact -->
	<section class="grid grid-cols-1 gap-4 sm:grid-cols-2">
		<PersonAddressFields
			bind:address={editData.address}
			bind:city={editData.city}
			bind:postalCode={editData.postalCode}
			bind:district={editData.district}
			errors={firstMessages(serverErrors)}
		/>

		<PersonContactFields
			bind:phone={editData.phone}
			bind:email={editData.email}
			phoneToComplete={missingContact.includes('phone')}
			emailToComplete={missingContact.includes('email')}
			errors={firstMessages(serverErrors)}
		/>
	</section>

	<Separator />

	<!-- SECTION 2 : les mêmes cartes, au même endroit qu'en lecture (HostProfile) :
	     Zone d'accueil | Capacités, Composition du foyer | Type de chats, puis Animaux en entier.
	     2 colonnes dès la tablette, de même hauteur sur une ligne | Mobile 1 -->
	<section class="grid grid-cols-1 gap-4 sm:grid-cols-2">
		<HostHomeFields bind:data={editData} errors={firstMessages(serverErrors)} />

		<HostCapacityFields bind:data={editData} />

		<HostHouseholdFields bind:data={editData} errors={firstMessages(serverErrors)} />

		<HostCatTypeFields bind:data={editData} errors={firstMessages(serverErrors)} />

		<div class="sm:col-span-2">
			<HostAnimalsFields bind:data={editData} errors={firstMessages(serverErrors)} />
		</div>
	</section>

	<Separator />

	<!-- SECTION 3 : Descriptions (inchangé) -->
	<section class="space-y-4">
		<HostDescriptionFields bind:data={editData} errors={firstMessages(serverErrors)} />

		{#if editData.actif === 'STOP'}
			<SectionCard
				icon={HOST_SECTION_CONFIG.stopActivity.icon}
				title={HOST_SECTION_CONFIG.stopActivity.label}
				color={HOST_SECTION_CONFIG.stopActivity.color}
			>
				<TextareaField
					id="stopActivity"
					name="stopActivity"
					bind:value={editData.stopActivity}
					placeholder="Raison de l’arrêt…"
				/>
			</SectionCard>

			<Separator />
		{/if}

		<SectionCard
			icon={HOST_SECTION_CONFIG.additionalInformation.icon}
			title={HOST_SECTION_CONFIG.additionalInformation.label}
			color={HOST_SECTION_CONFIG.additionalInformation.color}
		>
			<TextareaField
				id="additionalInformation"
				name="additionalInformation"
				bind:value={editData.additionalInformation}
				placeholder="Informations additionnelles…"
			/>
		</SectionCard>
	</section>

	<Separator />

	<!-- SECTION 4 : Actions -->
	<!-- PC : une ligne, comme avant | Mobile : Enregistrer en haut, actions dangereuses en dessous -->
	<section class="flex flex-col-reverse gap-4 lg:flex-row lg:justify-between">
		<div class="flex flex-wrap gap-2 lg:gap-4">
			<!-- La blacklist retrouve le compte par son email : il en faut un vrai -->
			{#if !isBlacklisted && editData.email}
				<!-- Même module que la page Blacklist : le compte est retrouvé par son email -->
				<BlacklistAddDialog
					email={editData.email}
					name={`${editData.firstName} ${editData.lastName}`}
					trigger="button"
					onSuccess={handleBlacklisted}
				/>
			{/if}

			<DeleteButton
				entityId={profileId}
				firstName={editData.firstName}
				lastName={editData.lastName}
				{isDeleting}
				{isSaving}
				showDelete={true}
				deleteLabel="Supprimer la FA"
				deleteConfirmMessage="Impossible tant que des chats sont chez elle. Si elle a déjà accueilli des chats, elle passe « Arrêtée » pour rester dans leur historique. Son compte bénévole, si elle en a un, reste."
				onSuccess={handleDeleted}
			/>
		</div>

		<SaveCancelButtons onCancel={handleCancelClick} {isSaving} />
	</section>
</form>
