<script lang="ts">
	import { toastInvitationError } from '#lib/components/invitations/invitationError.ts';
	import HostHouseholdFields from '#lib/components/hosts/fields/HostHouseholdFields.svelte';
	import PersonProfileFields from '#lib/components/person/PersonProfileFields.svelte';
	import PersonContactFields from '#lib/components/person/PersonContactFields.svelte';
	import PersonAddressFields from '#lib/components/person/PersonAddressFields.svelte';
	import PersonFromProfile from '#lib/components/person/PersonFromProfile.svelte';
	import HostAnimalsFields from '#lib/components/hosts/fields/HostAnimalsFields.svelte';
	import HostHomeFields from '#lib/components/hosts/fields/HostHomeFields.svelte';
	import HostCapacityFields from '#lib/components/hosts/fields/HostCapacityFields.svelte';
	import HostCatTypeFields from '#lib/components/hosts/fields/HostCatTypeFields.svelte';
	import HostDescriptionFields from '#lib/components/hosts/fields/HostDescriptionFields.svelte';
	import { createHostSchema } from '#lib/schemas/host.ts';
	import { getFieldError, flattenErrors, firstMessages } from '#lib/utils/zodErrors.ts';
	import type { FlattenedErrors } from '#lib/utils/zodErrors.ts';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Separator } from '#lib/components/ui/separator/index.js';
	import { toast } from 'svelte-sonner';
	import { enhance, type SubmitFunction } from '$app/forms';
	import SelectField from '../fields/SelectField.svelte';
	import SwitchField from '../fields/SwitchField.svelte';
	import TextareaField from '../fields/TextareaField.svelte';
	import SectionCard from '../cards/SectionCard.svelte';
	import { HOST_TYPE_OPTIONS, HOST_SECTION_CONFIG } from '#lib/constants/host.ts';
	import SaveCancelButtons from '../buttons/SaveCancelButtons.svelte';
	import {
		emptyNewHostForm,
		newHostFormFrom,
		toCreateHostInput,
		type NewHostForm,
		type NewHostInitialData
	} from './newHostForm.ts';

	interface Props {
		open?: boolean;
		onCancel?: () => void;
		/** Une demande FA : le formulaire est pré-rempli avec ses réponses */
		initialData?: NewHostInitialData | null;
		/** L'identifiant de cette demande, envoyé avec la création */
		formId?: string;
		/**
		 * Une bénévole qui devient FA : initialData est SON profil. Ses coordonnées sont
		 * affichées sans être modifiables (la FA est rattachée à son profil)
		 */
		fromProfile?: boolean;
		/**
		 * « Modifier » une candidature en attente : son identifiant. Le formulaire part pré-rempli,
		 * et l'enregistrement envoie un NOUVEAU lien (l'ancien ne marche plus)
		 */
		invitationId?: string;
		/** Après une modification : l'identifiant de la nouvelle candidature */
		onSaved?: (invitationId: string) => void;
	}

	let {
		open = $bindable(false),
		onCancel,
		initialData = null,
		formId = '',
		fromProfile = false,
		invitationId = '',
		onSaved
	}: Props = $props();

	let isSubmitting = $state(false);
	let fieldErrors: FlattenedErrors = $state({});

	// Tous les champs dans UN objet (voir newHostForm.ts)
	let form = $state<NewHostForm>(emptyNewHostForm());

	// Pré-remplissage avec la demande FA, à chaque ouverture
	$effect(() => {
		if (open && initialData) form = newHostFormFrom(initialData);
	});

	// ✅ VALIDATION CÔTÉ CLIENT
	function validateForm(): boolean {
		const result = createHostSchema.safeParse(toCreateHostInput(form));

		if (!result.success) {
			// Un message par champ : la forme qu'attend getFieldError
			fieldErrors = flattenErrors(result.error);
			toast.error('Corrigez les champs signalés en rouge');
			return false;
		}

		fieldErrors = {};
		return true;
	}

	function resetForm() {
		form = emptyNewHostForm();
		fieldErrors = {};
	}

	// ✅ HANDLER USE:ENHANCE
	const handleEnhance: SubmitFunction = ({ formData, cancel }) => {
		if (!validateForm()) {
			cancel();
			return;
		}

		// Booléens envoyés explicitement, indépendamment du rendu DOM
		formData.set('actif', form.actif);
		formData.set('isAvailable', String(form.isAvailable));
		formData.set('outdoor', form.outdoor);
		formData.set('car', String(form.car));
		formData.set('isStockFeed', String(form.isStockFeed));
		formData.set('hasAnimalsAtHome', String(form.hasAnimalsAtHome));
		formData.set('kittyAndKitten', String(form.kittyAndKitten));
		formData.set('formId', formId);
		if (invitationId) formData.set('invitationId', invitationId);

		isSubmitting = true;

		return async ({ result, update }) => {
			if (result.type === 'success') {
				// Le serveur envoie une invitation : son message dit à qui, et si l'email est parti
				const message = (result.data?.message as string) ?? 'Invitation envoyée';
				if (result.data?.emailSent === false) toast.warning(message);
				else toast.success(message);
				resetForm();
				open = false;
				await update();
				if (invitationId && typeof result.data?.invitationId === 'string') {
					onSaved?.(result.data.invitationId);
				}
			} else if (result.type === 'failure') {
				if (result.data?.errors) {
					// Le serveur renvoie { champ: ['message'] } : on garde le 1er message
					fieldErrors = firstMessages(result.data.errors);
					toast.error('Certaines informations sont invalides : vérifiez le formulaire');
				} else {
					// Ex : « Déposez d'abord la Convention FA dans la page Documents… »
					toastInvitationError(result.data, 'Erreur lors de la création');
				}
				await update();
			} else if (result.type === 'error') {
				toast.error('Une erreur est survenue. Réessayez.');
				console.error('Erreur:', result.error);
			}

			isSubmitting = false;
		};
	};

	const handleCancelClick = () => {
		open = false;
		onCancel?.();
	};
	import RequiredLegend from '#lib/components/fields/RequiredLegend.svelte';
</script>

<!-- Template -->
<Dialog.Root bind:open>
	<Dialog.Content size="xl" class="max-h-[90dvh] overflow-y-auto">
		<Dialog.Header>
			<Dialog.Title>
				{invitationId
					? 'Modifier la candidature'
					: fromProfile
						? `${form.firstName} ${form.lastName} devient famille d’accueil`
						: 'Créer une nouvelle famille d’accueil'}
			</Dialog.Title>
			<Dialog.Description>
				{#if invitationId}
					À l’enregistrement, elle reçoit un nouveau lien pour accepter la Convention FA : l’ancien
					lien ne marchera plus.
				{:else}
					Remplissez les champs obligatoires (*). Elle recevra un email pour lire et accepter la
					Convention FA : la famille d’accueil sera créée à ce moment-là.
				{/if}
			</Dialog.Description>
		</Dialog.Header>
		<RequiredLegend class="-mt-3" />

		<form method="POST" action="?/createHost" use:enhance={handleEnhance} class="space-y-6">
			<!-- SECTION 1 : PC 4 colonnes (comme avant) | Tablette 2 | Mobile 1 -->
			<section class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
				<!-- Statut -->
				<SectionCard
					icon={HOST_SECTION_CONFIG.statuts.icon}
					title={HOST_SECTION_CONFIG.statuts.label}
					color={HOST_SECTION_CONFIG.statuts.color}
				>
					<div class="grid gap-4">
						<SelectField
							id="type"
							name="type"
							label="Type d’accueil"
							bind:value={form.type}
							options={HOST_TYPE_OPTIONS}
							size="sm"
							disabled={isSubmitting}
						/>

						<SwitchField
							id="isAvailable"
							name="isAvailable"
							label="Disponibilité"
							checked={form.isAvailable ?? false}
							checkedLabel="✓ Disponible"
							uncheckedLabel="✗ Indisponible"
							onChange={(value) => (form.isAvailable = value)}
							disabled={isSubmitting}
						/>
					</div>
				</SectionCard>

				{#if fromProfile}
					<!-- Personne déjà connue : ses coordonnées, en lecture -->
					<PersonFromProfile
						person={form}
						errors={fieldErrors}
						class="sm:col-span-1 lg:col-span-3"
					/>
				{:else}
					<!-- Profil -->
					<PersonProfileFields
						bind:firstName={form.firstName}
						bind:lastName={form.lastName}
						bind:birthDate={form.birthDate}
						errors={fieldErrors}
						disabled={isSubmitting}
					/>

					<!-- Adresse -->
					<PersonAddressFields
						bind:address={form.address}
						bind:city={form.city}
						bind:postalCode={form.postalCode}
						bind:district={form.district}
						errors={fieldErrors}
						disabled={isSubmitting}
					/>

					<!-- Contact -->
					<PersonContactFields
						bind:phone={form.phone}
						bind:email={form.email}
						errors={fieldErrors}
						disabled={isSubmitting}
					/>
				{/if}
			</section>

			<Separator />

			<!-- SECTION 2 : PC 4 colonnes (comme avant) | Tablette 2 | Mobile 1 -->
			<!-- Les cartes au même endroit que sur la fiche (HostProfile) : 2 colonnes, Animaux en entier -->
			<div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
				<!-- Zone d'accueil -->
				<HostHomeFields bind:data={form} errors={fieldErrors} disabled={isSubmitting} />

				<!-- Capacités -->
				<HostCapacityFields bind:data={form} disabled={isSubmitting} />

				<!-- Composition du foyer -->
				<HostHouseholdFields bind:data={form} errors={fieldErrors} disabled={isSubmitting} />

				<!-- Chats -->
				<HostCatTypeFields bind:data={form} errors={fieldErrors} disabled={isSubmitting} />

				<!-- Animaux -->
				<div class="sm:col-span-2">
					<HostAnimalsFields bind:data={form} errors={fieldErrors} disabled={isSubmitting} />
				</div>
			</div>

			<Separator />

			<!-- SECTION 3 : Descriptions (inchangé) -->
			<section class="space-y-4">
				<HostDescriptionFields bind:data={form} errors={fieldErrors} disabled={isSubmitting} />

				<SectionCard
					icon={HOST_SECTION_CONFIG.additionalInformation.icon}
					title={HOST_SECTION_CONFIG.additionalInformation.label}
					color={HOST_SECTION_CONFIG.additionalInformation.color}
				>
					<TextareaField
						id="additionalInformation"
						name="additionalInformation"
						label="Informations additionnelles"
						bind:value={form.additionalInformation}
						placeholder="Informations additionnelles…"
						error={getFieldError(fieldErrors, 'additionalInformation')}
						disabled={isSubmitting}
					/>
				</SectionCard>
			</section>

			<Separator />

			<SaveCancelButtons
				onCancel={handleCancelClick}
				isSaving={isSubmitting}
				sticky
				saveLabel={invitationId ? 'Enregistrer et renvoyer le lien' : 'Enregistrer'}
			/>
		</form>
	</Dialog.Content>
</Dialog.Root>
