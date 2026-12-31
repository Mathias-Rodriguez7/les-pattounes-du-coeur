<script lang="ts">
	import { page } from '$app/state';
	import { canPublishCats } from '#lib/permissions/publication.ts';
	import { untrack } from 'svelte';
	import { createCatSchema } from '#lib/schemas/cat.ts';
	import { getFieldError, flattenErrors } from '#lib/utils/zodErrors.ts';
	import type { FlattenedErrors } from '#lib/utils/zodErrors.ts';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Separator } from '#lib/components/ui/separator/index.js';
	import { toast } from 'svelte-sonner';
	import { enhance, type SubmitFunction } from '$app/forms';
	import { format } from 'date-fns';
	import CheckboxField from '../fields/CheckboxField.svelte';
	import TriStateField from '#lib/components/fields/TriStateField.svelte';
	import OutdoorField from '#lib/components/fields/OutdoorField.svelte';
	import type { Outdoor } from '@prisma/client';
	import DatePicker from '../fields/DatePicker.svelte';
	import InputField from '../fields/InputField.svelte';
	import SelectField from '../fields/SelectField.svelte';
	import SwitchField from '../fields/SwitchField.svelte';
	import TextareaField from '../fields/TextareaField.svelte';
	import SectionCard from '../cards/SectionCard.svelte';
	import {
		CAT_SEX,
		ASSO_CAT_STATUS,
		CAT_HAIR_LENGTH,
		CAT_VACCINATE,
		CAT_SECTION_CONFIG
	} from '#lib/constants/cat.ts';
	import SaveCancelButtons from '../buttons/SaveCancelButtons.svelte';

	interface Props {
		open?: boolean;
		onCancel?: () => void;
		/** Créé depuis un SOS (page SOS) : le chat y sera rattaché */
		sosId?: string | null;
		/** Le texte de départ du champ « Origine » (ex : le lieu du SOS) */
		initialOrigin?: string;
	}

	let { open = $bindable(false), onCancel, sosId = null, initialOrigin = '' }: Props = $props();
	let isSubmitting = $state(false);
	let fieldErrors: FlattenedErrors = $state({});

	// Identité
	let catNumber = $state('');
	let name = $state('');
	let sex = $state('UNKNOWN');
	let birthDate = $state<Date | undefined>(undefined);
	let status = $state('AVAILABLE');
	// Visible tout de suite : seulement l'admin et la communication (les autres proposent le chat)
	const mayPublish = $derived(canPublishCats(page.data.user?.role));
	let isVisible = $state(false);

	// Profil
	let color = $state('');
	let hairLength = $state('');
	let origin = $state('');

	// Compatibilités
	let isOkDog = $state<boolean | null>(null);
	let isOkCat = $state<boolean | null>(null);
	let isOkChild = $state<boolean | null>(null);
	let outdoorNeed = $state<Outdoor | null>(null);

	// Santé
	let vaccinate = $state('');
	let isFivTest = $state(false);
	let isDeworming = $state(false);
	let isSterilize = $state(false);
	let isAlreadySterilized = $state(false);
	let isIdentify = $state(false);
	let chipId = $state('');

	// Description
	let description = $state('');

	function validateForm(): boolean {
		const result = createCatSchema.safeParse({
			catNumber: catNumber.trim(),
			name: name.trim() || null,
			sex,
			// format() : date locale, sans décalage de fuseau horaire
			birthDate: birthDate ? format(birthDate, 'yyyy-MM-dd') : null,
			status,
			isVisible,

			color: color.trim() || null,
			hairLength: hairLength || null,
			origin: origin.trim() || null,

			isOkDog,
			isOkCat,
			isOkChild,
			outdoorNeed,

			vaccinate: vaccinate || null,
			isFivTest,
			isDeworming,
			isSterilize,
			isAlreadySterilized,
			isIdentify,
			chipId: chipId.trim() || null,

			description: description.trim() || null
		});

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
		catNumber = '';
		name = '';
		sex = 'UNKNOWN';
		birthDate = undefined;
		status = 'AVAILABLE';
		// Comme avant pour l'admin et la communication (visible) ; masqué pour les autres
		isVisible = mayPublish;

		color = '';
		hairLength = '';
		origin = '';

		isOkDog = null;
		isOkCat = null;
		isOkChild = null;
		outdoorNeed = null;

		vaccinate = '';
		isFivTest = false;
		isDeworming = false;
		isSterilize = false;
		isAlreadySterilized = false;
		isIdentify = false;
		chipId = '';

		description = '';

		fieldErrors = {};
	}

	// Vide le formulaire à chaque fermeture (Annuler, croix, Échap, clic à côté).
	// À l'ouverture depuis un SOS : l'origine reprend le lieu du SOS
	$effect(() => {
		if (!open) resetForm();
		// untrack : seule l'ouverture déclenche ; vider le champ ne le re-remplit pas
		else if (initialOrigin) untrack(() => (origin ||= initialOrigin));
	});

	const handleEnhance: SubmitFunction = ({ cancel }) => {
		// cancel() ANNULE réellement l'envoi (retourner une fonction vide ne l'annulait pas)
		if (!validateForm()) {
			cancel();
			return;
		}

		isSubmitting = true;

		return async ({ result, update }) => {
			if (result.type === 'success') {
				toast.success('Chat créé');
				open = false;
				await update();
			} else if (result.type === 'failure') {
				if (result.data?.errors) {
					fieldErrors = result.data.errors as FlattenedErrors;
				}
				toast.error((result.data?.error as string) || 'Erreur lors de la création');
				await update({ reset: false });
			} else if (result.type === 'error') {
				toast.error('Une erreur est survenue. Réessayez.');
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

<Dialog.Root bind:open>
	<Dialog.Content size="xl" class="max-h-[90dvh] overflow-y-auto">
		<Dialog.Header>
			<Dialog.Title>{sosId ? 'Créer un chat depuis ce SOS' : 'Créer un nouveau chat'}</Dialog.Title>
			<Dialog.Description>
				Seul le numéro de suivi (*) est obligatoire, les autres champs peuvent être complétés plus
				tard
			</Dialog.Description>
		</Dialog.Header>
		<RequiredLegend class="-mt-3" />

		<form method="POST" action="?/createCat" use:enhance={handleEnhance} class="space-y-6">
			{#if sosId}
				<!-- Le serveur rattache le chat au SOS, et donne le chat à la bénévole qui le traite -->
				<input type="hidden" name="sosId" value={sosId} />
			{/if}
			<!-- Identité & Statut : PC 2 colonnes (comme avant) | Mobile empilés -->
			<section class="grid grid-cols-1 gap-4 lg:grid-cols-2">
				<SectionCard
					icon={CAT_SECTION_CONFIG.statuts.icon}
					title={CAT_SECTION_CONFIG.statuts.label}
					color={CAT_SECTION_CONFIG.statuts.color}
				>
					<div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
						<InputField
							id="catNumber"
							name="catNumber"
							label="Numéro de suivi"
							bind:value={catNumber}
							placeholder="C2509026"
							error={getFieldError(fieldErrors, 'catNumber')}
							required
							size="sm"
							disabled={isSubmitting}
						/>

						<SelectField
							id="status"
							name="status"
							label="Statut"
							bind:value={status}
							options={ASSO_CAT_STATUS}
							error={getFieldError(fieldErrors, 'status')}
							size="sm"
							disabled={isSubmitting}
						/>

						{#if mayPublish}
							<SwitchField
								id="isVisible"
								name="isVisible"
								label="Visibilité"
								checked={isVisible}
								checkedLabel="✓ Visible"
								uncheckedLabel="✗ Masqué"
								onChange={(value) => (isVisible = value)}
								disabled={isSubmitting}
							/>
						{/if}
					</div>
				</SectionCard>

				<SectionCard
					icon={CAT_SECTION_CONFIG.profile.icon}
					title={CAT_SECTION_CONFIG.profile.label}
					color={CAT_SECTION_CONFIG.profile.color}
				>
					<div class="grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-2">
						<InputField
							id="name"
							name="name"
							label="Nom"
							bind:value={name}
							placeholder="Sans nom"
							error={getFieldError(fieldErrors, 'name')}
							size="sm"
							disabled={isSubmitting}
						/>

						<SelectField
							id="sex"
							name="sex"
							label="Sexe"
							bind:value={sex}
							options={CAT_SEX}
							error={getFieldError(fieldErrors, 'sex')}
							size="sm"
							disabled={isSubmitting}
						/>

						<DatePicker
							name="birthDate"
							value={birthDate}
							onSelect={(date) => (birthDate = date)}
							label="Date de naissance"
							error={getFieldError(fieldErrors, 'birthDate')}
						/>

						<InputField
							id="color"
							name="color"
							label="Couleur"
							bind:value={color}
							placeholder="Noir et blanc"
							size="sm"
							disabled={isSubmitting}
						/>

						<SelectField
							id="hairLength"
							name="hairLength"
							label="Longueur de poil"
							bind:value={hairLength}
							options={CAT_HAIR_LENGTH}
							error={getFieldError(fieldErrors, 'hairLength')}
							size="sm"
							disabled={isSubmitting}
						/>

						<InputField
							id="origin"
							name="origin"
							label="Origine"
							bind:value={origin}
							placeholder="Association, particulier…"
							size="sm"
							disabled={isSubmitting}
						/>
					</div>
				</SectionCard>
			</section>

			<Separator />

			<!-- Compatibilités & Santé (déjà responsive) -->
			<div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
				<SectionCard
					icon={CAT_SECTION_CONFIG.compatibility.icon}
					title={CAT_SECTION_CONFIG.compatibility.label}
					color={CAT_SECTION_CONFIG.compatibility.color}
				>
					<!-- Libellés courts : 2 colonnes même sur mobile -->
					<div class="grid grid-cols-2 gap-4">
						<TriStateField
							id="isOkDog"
							name="isOkDog"
							label="Chien"
							bind:value={isOkDog}
							disabled={isSubmitting}
						/>
						<TriStateField
							id="isOkCat"
							name="isOkCat"
							label="Chat"
							bind:value={isOkCat}
							disabled={isSubmitting}
						/>
						<TriStateField
							id="isOkChild"
							name="isOkChild"
							label="Enfant"
							bind:value={isOkChild}
							disabled={isSubmitting}
						/>
						<!-- Toute la ligne : 4 pastilles -->
						<div class="col-span-2">
							<OutdoorField
								id="outdoorNeed"
								name="outdoorNeed"
								label="Besoin d’extérieur"
								kind="cat"
								bind:value={outdoorNeed}
								disabled={isSubmitting}
							/>
						</div>
					</div>
				</SectionCard>

				<SectionCard
					icon={CAT_SECTION_CONFIG.health.icon}
					title={CAT_SECTION_CONFIG.health.label}
					color={CAT_SECTION_CONFIG.health.color}
				>
					<div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
						<SelectField
							id="vaccinate"
							name="vaccinate"
							label="Vaccination"
							bind:value={vaccinate}
							options={CAT_VACCINATE}
							error={getFieldError(fieldErrors, 'vaccinate')}
							size="sm"
							disabled={isSubmitting}
						/>

						<InputField
							id="chipId"
							name="chipId"
							label="N° de puce"
							bind:value={chipId}
							placeholder="250269812345678"
							error={getFieldError(fieldErrors, 'chipId')}
							size="sm"
							disabled={isSubmitting}
						/>

						<CheckboxField
							id="isFivTest"
							name="isFivTest"
							label="Test FIV/FeLV fait"
							checked={isFivTest}
							onChange={(value) => (isFivTest = value)}
							disabled={isSubmitting}
						/>
						<CheckboxField
							id="isDeworming"
							name="isDeworming"
							label="Vermifugé"
							checked={isDeworming}
							onChange={(value) => (isDeworming = value)}
							disabled={isSubmitting}
						/>
						<CheckboxField
							id="isSterilize"
							name="isSterilize"
							label="À stériliser"
							checked={isSterilize}
							onChange={(value) => (isSterilize = value)}
							disabled={isSubmitting}
						/>
						<CheckboxField
							id="isAlreadySterilized"
							name="isAlreadySterilized"
							label="Déjà stérilisé"
							checked={isAlreadySterilized}
							onChange={(value) => (isAlreadySterilized = value)}
							disabled={isSubmitting}
						/>
						<CheckboxField
							id="isIdentify"
							name="isIdentify"
							label="Identifié"
							checked={isIdentify}
							onChange={(value) => (isIdentify = value)}
							disabled={isSubmitting}
						/>
					</div>
				</SectionCard>
			</div>

			<Separator />

			<!-- Description -->
			<SectionCard
				icon={CAT_SECTION_CONFIG.description.icon}
				title={CAT_SECTION_CONFIG.description.label}
				color={CAT_SECTION_CONFIG.description.color}
			>
				<TextareaField
					id="description"
					name="description"
					label="Description"
					bind:value={description}
					placeholder="Caractère, histoire, particularités…"
					disabled={isSubmitting}
				/>
			</SectionCard>

			<Separator />

			<SaveCancelButtons onCancel={handleCancelClick} isSaving={isSubmitting} sticky />
		</form>
	</Dialog.Content>
</Dialog.Root>
