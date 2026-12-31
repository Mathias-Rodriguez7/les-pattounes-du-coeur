<script lang="ts">
	import { keepDraft } from '#lib/forms/draft.ts';
	import { page } from '$app/state';
	import { setAutofill } from '#lib/forms/autofill.ts';
	import KnownPersonSummary from './KnownPersonSummary.svelte';
	import type { KnownPerson } from '#lib/types/form.ts';
	import { HOUSEHOLD_FIELDS } from '#lib/hosts/household.ts';
	import { toast } from 'svelte-sonner';
	import { get } from 'svelte/store';
	import { type SuperValidated, type Infer, superForm } from 'sveltekit-superforms';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import type { HostType } from '@prisma/client';
	import {
		hostFormSchema,
		hostStep1Schema,
		hostStep2Schema,
		hostStep3Schema,
		hostStep4Schema
	} from '#lib/schemas/formShema/hostForm.ts';
	import InputField from '#lib/components/fields/InputField.svelte';
	import SelectField from '#lib/components/fields/SelectField.svelte';
	import CheckboxField from '#lib/components/fields/CheckboxField.svelte';
	import OutdoorField from '#lib/components/fields/OutdoorField.svelte';
	import TextareaField from '#lib/components/fields/TextareaField.svelte';
	import DatePicker from '#lib/components/fields/DatePicker.svelte';
	import { PERSON_MAX_YEARS, yearsAgo } from '#lib/utils/dateLimits.ts';
	import { DISTRICT_OPTIONS } from '#lib/utils/districts.ts';
	import { zodFieldErrors } from '#lib/utils/zodErrors.ts';

	// Annoter les props (et non `$props<…>()`) : sinon `data` est `any`, et tout le formulaire perd ses types
	let {
		data,
		onSuccess,
		known = null
	}: {
		data: SuperValidated<Infer<typeof hostFormSchema>>;
		/** Envoyé : la page referme la fenêtre (un formulaire vidé mais resté ouvert affichait
		 *  « Ce champ est obligatoire » sous chaque champ déjà rempli une fois) */
		onSuccess?: () => void;
		/** Ouvert depuis le lien personnel d'une admin : ce que l'association sait déjà d'elle.
		 *  L'étape « Vos coordonnées » est passée (déjà remplie), un encadré la résume. */
		known?: KnownPerson | null;
	} = $props();

	// Le navigateur peut préremplir les champs (person : contact + adresse postale)
	setAutofill('person');

	// svelte-ignore state_referenced_locally
	const firstStep = known ? 2 : 1;
	let step = $state(firstStep);
	// Le nom des étapes : l'en-tête et le bouton « Suivant : … » (FormSteps, FormStepNav)
	const STEPS = ['Vous', 'Logement', 'Expérience', 'Engagement'];
	const totalSteps = STEPS.length;

	// superForm ne doit recevoir que les données de DÉPART : il gère ensuite son propre état
	// svelte-ignore state_referenced_locally
	const form = superForm(data, {
		validators: zod4Client(hostFormSchema),
		onResult({ result }) {
			if (result.type === 'success') {
				draft.clear();
				// Pas de message : la fenêtre affiche « Et maintenant ? » (onSuccess)
				birthDate = undefined;
				form.reset();
				onSuccess?.();
				step = firstStep;
			}
			if (result.type === 'failure') {
				// Erreur de validation : on affiche l'étape concernée
				if (result.status === 400) goToFirstStepWithError(get(errors));
				toast.error(
					result.status === 400
						? 'Corrigez les champs signalés en rouge'
						: ((result.data?.message as string) ?? 'Une erreur s’est produite')
				);
			}
		}
	});

	const { form: formData, enhance, errors, delayed } = form;

	// Brouillon gardé dans l'onglet pendant la saisie (lib/forms/draft.ts)
	const draft = keepDraft('famille-accueil', formData, (data) => {
		if (data.birthDate) birthDate = new Date(String(data.birthDate));
	});

	// Validation par étape + affichage des erreurs
	function validateCurrentStep(): boolean {
		const schema =
			step === 1
				? hostStep1Schema
				: step === 2
					? hostStep2Schema
					: step === 3
						? hostStep3Schema
						: hostStep4Schema;

		const result = schema.safeParse(get(formData));

		if (!result.success) {
			const fieldErrors = zodFieldErrors(result.error) as Record<string, string[]>;
			errors.update((current) => {
				const next = { ...current } as Record<string, string[] | undefined>;
				for (const [key, messages] of Object.entries(fieldErrors)) {
					next[key] = messages;
				}
				return next as typeof current;
			});
			toast.error('Corrigez les champs signalés avant de continuer');
			return false;
		}
		return true;
	}

	function nextStep() {
		if (!validateCurrentStep()) return;
		if (step < totalSteps) step++;
	}

	function prevStep() {
		if (step > 1) step--;
	}

	// Les champs de chaque étape (ceux de son schéma) : pour retrouver où est une erreur
	const stepSchemas = [hostStep1Schema, hostStep2Schema, hostStep3Schema, hostStep4Schema];

	/** Affiche la première étape qui contient une erreur (sinon, l'erreur serait cachée) */
	function goToFirstStepWithError(fieldErrors: Record<string, unknown>) {
		const index = stepSchemas.findIndex((schema) =>
			Object.keys(schema.shape).some((field) => fieldErrors[field])
		);
		if (index !== -1) step = index + 1;
	}

	// DatePicker manipule un Date, le schéma attend 'YYYY-MM-DD'
	let birthDate = $state<Date | undefined>(undefined);
	function onBirthDateSelect(date: Date) {
		birthDate = date;
		$formData.birthDate = date.toISOString().split('T')[0] as never;
	}

	/** Champ nombre facultatif : '' (champ vide) ↔ null (pas de valeur) */
	const toNullableNumber = (v: string | number | undefined) =>
		v === '' || v === undefined ? null : Number(v);

	// OPTIONS (constantes : elles ne changent jamais)

	const hostTypes = [
		{ value: 'CLASSIC', label: 'Famille d’accueil classique' },
		{ value: 'RELAY', label: 'Famille relais' }
	];

	const healOptions = [
		{ value: 'NO', label: 'Aucun soin' },
		{ value: 'LIGHT', label: 'Soins légers' },
		{ value: 'HEAVY', label: 'Soins importants' },
		{ value: 'HEAVY_STING', label: 'Soins très lourds' }
	];

	const socializeOptions = [
		{ value: 'NO', label: 'Non' },
		{ value: 'FEARFUL', label: 'Chats craintifs' },
		{ value: 'WITHOUT_EX', label: 'Sans expérience' },
		{ value: 'EXPERIENCED', label: 'Expérimenté' }
	];

	const babyFeedingOptions = [
		{ value: 'NO', label: 'Non' },
		{ value: 'WITHOUT_EX', label: 'Sans expérience' },
		{ value: 'EXPERIENCED', label: 'Expérimenté' },
		{ value: 'RELAY', label: 'Relais biberonnage' }
	];

	// `presence` est un texte libre dans la fiche FA : on enregistre la phrase, pas un code
	const presenceOptions = [
		'Toujours à la maison',
		'Présent une bonne partie de la journée',
		'Présent surtout le soir',
		'Disponible le week-end',
		'Présence occasionnelle'
	].map((label) => ({ value: label, label }));
	import RequiredLegend from '#lib/components/fields/RequiredLegend.svelte';
	import SpamTrap from '#lib/components/forms/SpamTrap.svelte';
	import FormSteps from '#lib/components/forms/FormSteps.svelte';
	import FormStepNav from '#lib/components/forms/FormStepNav.svelte';
</script>

<form method="POST" action="?/host" use:enhance class="space-y-8">
	<!-- Anti-spam : pot de miel + délai de remplissage (vérifiés par le serveur) -->
	<SpamTrap idPrefix="host" />
	<!-- Le lien personnel (?lien=…) : désactivé une fois la candidature envoyée -->
	{#if known}<input
			type="hidden"
			name="lien"
			value={page.url.searchParams.get('lien') ?? ''}
		/>{/if}
	<RequiredLegend />
	<FormSteps steps={STEPS} current={step} />
	<!-- STEP 1 -->
	<div class:hidden={step !== 1} class="space-y-6">
		<div class="space-y-2">
			<h2 class="text-2xl font-semibold">Informations personnelles</h2>
			<p class="text-sm text-muted-foreground">Parlez-nous un peu de vous.</p>
		</div>

		<div class="grid grid-cols-2 gap-4">
			<InputField
				id="firstName"
				name="firstName"
				label="Prénom"
				required
				size="sm"
				bind:value={$formData.firstName}
				error={$errors.firstName?.[0]}
			/>
			<InputField
				id="lastName"
				name="lastName"
				label="Nom"
				required
				size="sm"
				bind:value={$formData.lastName}
				error={$errors.lastName?.[0]}
			/>
			<DatePicker
				minValue={yearsAgo(PERSON_MAX_YEARS)}
				name="birthDate"
				value={birthDate}
				onSelect={onBirthDateSelect}
				label="Date de naissance"
				error={$errors.birthDate?.[0]}
			/>
		</div>

		<div class="grid grid-cols-2 gap-2">
			<InputField
				id="email"
				name="email"
				label="Email"
				type="email"
				required
				size="sm"
				bind:value={$formData.email}
				placeholder="ex. : jean@exemple.fr"
				error={$errors.email?.[0]}
			/>
			<InputField
				id="phone"
				name="phone"
				label="Téléphone"
				required
				size="sm"
				placeholder="ex. : 06 12 34 56 78"
				bind:value={$formData.phone}
				error={$errors.phone?.[0]}
			/>
		</div>

		<div class="space-y-4">
			<InputField
				id="address"
				name="address"
				label="Adresse"
				required
				size="sm"
				bind:value={$formData.address}
				placeholder="ex. : 12 rue de la Paix"
				error={$errors.address?.[0]}
			/>
			<div class="grid grid-cols-3 gap-4">
				<InputField
					id="city"
					name="city"
					label="Ville"
					required
					size="sm"
					bind:value={$formData.city}
					placeholder="ex. : Montpellier"
					error={$errors.city?.[0]}
				/>
				<InputField
					id="postalCode"
					name="postalCode"
					label="Code postal"
					required
					size="sm"
					bind:value={$formData.postalCode}
					placeholder="ex. : 34000"
					error={$errors.postalCode?.[0]}
				/>
				{#if $formData.city?.toLowerCase() === 'montpellier'}
					<SelectField
						id="district"
						name="district"
						label="Quartier"
						placeholder="Quartier"
						size="sm"
						options={DISTRICT_OPTIONS}
						bind:value={() => $formData.district ?? '', (v) => ($formData.district = v || null)}
					/>
				{/if}
			</div>
		</div>
	</div>

	<!-- STEP 2 -->
	<div class:hidden={step !== 2} class="space-y-6">
		{#if known}
			<KnownPersonSummary person={known} onEdit={() => (step = 1)} />
		{/if}
		<h2 class="text-xl font-semibold">Accueil & capacités</h2>

		<!-- La fiche FA enregistre une surface en m² (un nombre), pas une taille « petit / moyen / grand » -->
		<InputField
			id="space"
			name="space"
			label="Surface du logement (m²)"
			type="number"
			placeholder="ex. : 50"
			bind:value={$formData.space}
			error={$errors.space?.[0]}
			required
			size="sm"
		/>

		<TextareaField
			id="homeDescription"
			name="homeDescription"
			label="Description du foyer"
			placeholder="Décrivez votre logement…"
			bind:value={$formData.homeDescription}
			error={$errors.homeDescription?.[0]}
			required
		/>

		<OutdoorField
			id="outdoor"
			name="outdoor"
			label="Votre extérieur"
			kind="host"
			value={$formData.outdoor}
			onChange={(value) => {
				$formData.outdoor = value ?? 'NONE';
				if ($formData.outdoor === 'NONE') $formData.outsideDescription = null;
			}}
		/>

		{#if $formData.outdoor !== 'NONE'}
			<TextareaField
				id="outsideDescription"
				name="outsideDescription"
				label="Description de l’extérieur"
				placeholder="Jardin, balcon sécurisé…"
				bind:value={
					() => $formData.outsideDescription ?? '',
					(v) => ($formData.outsideDescription = v || null)
				}
				error={$errors.outsideDescription?.[0]}
				required
			/>
		{/if}

		<CheckboxField
			id="hasAnimalsAtHome"
			name="hasAnimalsAtHome"
			label="Des animaux vivent déjà chez vous ?"
			checked={$formData.hasAnimalsAtHome}
			onChange={(value) => {
				$formData.hasAnimalsAtHome = value;
				if (!value) {
					$formData.numberOfCatsAtHome = null;
					$formData.numberOfDogsAtHome = null;
					$formData.otherAnimalsAtHome = null;
				}
			}}
		/>

		{#if $formData.hasAnimalsAtHome}
			<div class="grid grid-cols-2 gap-4">
				<InputField
					id="numberOfCatsAtHome"
					name="numberOfCatsAtHome"
					label="Chats"
					type="number"
					bind:value={
						() => $formData.numberOfCatsAtHome ?? '',
						(v) => ($formData.numberOfCatsAtHome = toNullableNumber(v))
					}
					error={$errors.numberOfCatsAtHome?.[0]}
					size="sm"
				/>
				<InputField
					id="numberOfDogsAtHome"
					name="numberOfDogsAtHome"
					label="Chiens"
					type="number"
					bind:value={
						() => $formData.numberOfDogsAtHome ?? '',
						(v) => ($formData.numberOfDogsAtHome = toNullableNumber(v))
					}
					error={$errors.numberOfDogsAtHome?.[0]}
					size="sm"
				/>
			</div>

			<TextareaField
				id="otherAnimalsAtHome"
				name="otherAnimalsAtHome"
				label="Autres animaux"
				placeholder="Lapins, oiseaux, etc."
				bind:value={
					() => $formData.otherAnimalsAtHome ?? '',
					(v) => ($formData.otherAnimalsAtHome = v || null)
				}
			/>
		{/if}

		<!-- Composition du foyer (facultative) : les 4 champs viennent de HOUSEHOLD_FIELDS -->
		<fieldset class="space-y-3">
			<legend class="text-sm font-medium">Qui vit chez vous ?</legend>
			<div class="grid grid-cols-2 gap-4">
				{#each HOUSEHOLD_FIELDS as field (field.key)}
					<InputField
						id={field.key}
						name={field.key}
						label={`${field.label} (${field.hint})`}
						type="number"
						bind:value={
							() => $formData[field.key] ?? '', (v) => ($formData[field.key] = toNullableNumber(v))
						}
						error={$errors[field.key]?.[0]}
						size="sm"
					/>
				{/each}
			</div>
		</fieldset>
	</div>

	<!-- STEP 3 -->
	<div class:hidden={step !== 3} class="space-y-6">
		<h2 class="text-xl font-semibold">Expérience & capacités</h2>

		<SelectField
			id="type"
			name="type"
			label="Type d’accueil"
			placeholder="Choisir un type"
			options={hostTypes}
			bind:value={
				() => $formData.type ?? '', (v) => ($formData.type = (v || null) as HostType | null)
			}
			required
			size="sm"
		/>
		{#if $errors.type}
			<p class="-mt-4 text-xs text-red-500">{$errors.type[0]}</p>
		{/if}

		<SelectField
			id="heal"
			name="heal"
			label="Niveau de soins acceptés"
			placeholder="Choisir"
			options={healOptions}
			bind:value={$formData.heal}
			required
			size="sm"
		/>
		{#if $errors.heal}
			<p class="-mt-4 text-xs text-red-500">{$errors.heal[0]}</p>
		{/if}

		<SelectField
			id="socialize"
			name="socialize"
			label="Socialisation des chats"
			placeholder="Choisir"
			options={socializeOptions}
			bind:value={$formData.socialize}
			required
			size="sm"
		/>
		{#if $errors.socialize}
			<p class="-mt-4 text-xs text-red-500">{$errors.socialize[0]}</p>
		{/if}

		<SelectField
			id="babyFeeding"
			name="babyFeeding"
			label="Biberonnage"
			placeholder="Choisir"
			options={babyFeedingOptions}
			bind:value={$formData.babyFeeding}
			required
			size="sm"
		/>
		{#if $errors.babyFeeding}
			<p class="-mt-4 text-xs text-red-500">{$errors.babyFeeding[0]}</p>
		{/if}

		<CheckboxField
			id="car"
			name="car"
			label="Véhicule disponible"
			checked={$formData.car}
			onChange={(value) => ($formData.car = value)}
		/>
	</div>

	<!-- STEP 4 -->
	<div class:hidden={step !== 4} class="space-y-8">
		<div class="space-y-2">
			<h2 class="text-xl font-semibold">Engagement & disponibilité</h2>
			<p class="text-sm text-muted-foreground">
				Ces informations nous permettent de trouver les chats les plus adaptés à votre situation.
			</p>
		</div>

		<!-- Les mêmes champs que la fiche FA : catAdult, kitten, kittyAndKitten -->
		<div class="space-y-4">
			<div class="space-y-1">
				<h3 class="font-medium">Chats que vous pouvez accueillir</h3>
				<p class="text-sm text-muted-foreground">Combien de chats, et de quel profil ?</p>
			</div>

			<div class="grid grid-cols-2 gap-4">
				<InputField
					id="catAdult"
					name="catAdult"
					label="🐱 Chats adultes"
					type="number"
					bind:value={$formData.catAdult}
					error={$errors.catAdult?.[0]}
					size="sm"
				/>
				<InputField
					id="kitten"
					name="kitten"
					label="🐾 Chatons"
					type="number"
					bind:value={$formData.kitten}
					error={$errors.kitten?.[0]}
					size="sm"
				/>
			</div>

			<CheckboxField
				id="kittyAndKitten"
				name="kittyAndKitten"
				label="👩‍🍼 Une maman avec sa portée"
				checked={$formData.kittyAndKitten}
				onChange={(value) => ($formData.kittyAndKitten = value)}
			/>
		</div>

		<SelectField
			id="presence"
			name="presence"
			label="Présence dans le logement"
			placeholder="Sélectionner une présence"
			options={presenceOptions}
			bind:value={$formData.presence}
			required
			size="sm"
		/>
		{#if $errors.presence}
			<p class="-mt-4 text-xs text-red-500">{$errors.presence[0]}</p>
		{/if}

		<TextareaField
			id="motivation"
			name="motivation"
			label="Motivation"
			placeholder="Pourquoi souhaitez-vous devenir famille d’accueil ?"
			bind:value={$formData.motivation}
			error={$errors.motivation?.[0]}
			required
		/>

		<TextareaField
			id="additionalMessage"
			name="additionalMessage"
			label="Informations complémentaires"
			placeholder="Vous pouvez ajouter toute information utile (durée d’engagement prévue…)"
			bind:value={$formData.additionalMessage}
			error={$errors.additionalMessage?.[0]}
		/>
	</div>

	<!-- NAVIGATION : la même partout (FormStepNav) -->
	<FormStepNav
		{step}
		steps={STEPS}
		submitLabel="Envoyer la candidature"
		submitting={$delayed}
		onPrev={prevStep}
		onNext={nextStep}
	/>
</form>
