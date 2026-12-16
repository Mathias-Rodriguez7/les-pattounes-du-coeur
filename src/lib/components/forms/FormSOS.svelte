<script lang="ts">
	import { keepDraft } from '#lib/forms/draft.ts';
	import { toast } from 'svelte-sonner';
	import { setAutofill } from '#lib/forms/autofill.ts';
	import { type SuperValidated, type Infer, superForm } from 'sveltekit-superforms';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import { sosFormSchema } from '#lib/schemas/formShema/sosForm.ts';
	import {
		SOS_ALERT_TYPE_OPTIONS,
		SOS_CAT_COUNT_SHORT,
		SOS_DANGER_SHORT,
		SOS_SEEN_SINCE_OPTIONS,
		type SosAlertType
	} from '#lib/constants/sos.ts';
	import InputField from '#lib/components/fields/InputField.svelte';
	import SelectField from '#lib/components/fields/SelectField.svelte';
	import TextareaField from '#lib/components/fields/TextareaField.svelte';
	import ChoiceChips from '#lib/components/fields/ChoiceChips.svelte';
	import RequiredLegend from '#lib/components/fields/RequiredLegend.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Check, LoaderCircle, LocateFixed, Lock, X } from '@lucide/svelte';
	import type { SosCatCount, SosDanger } from '@prisma/client';
	import SpamTrap from '#lib/components/forms/SpamTrap.svelte';
	import FormSteps from '#lib/components/forms/FormSteps.svelte';
	import FormStepNav from '#lib/components/forms/FormStepNav.svelte';
	import { focusFirstError } from '#lib/forms/formGuard.ts';
	import { zodFieldErrors } from '#lib/utils/zodErrors.ts';
	import { get } from 'svelte/store';

	// Le formulaire SOS du site public, en trois ÉTAPES (maquette A) : le chat, où, et la personne.
	// Chaque étape est vérifiée avec sa part du schéma avant de passer à la suivante (avant : les
	// bulles du navigateur ne voyaient pas les pastilles, et tout tombait sur « Rue ou lieu »).
	// Envoyé : la fenêtre affiche « Et maintenant ? » (onSuccess) et un mail de confirmation part.
	let {
		data,
		onSuccess
	}: {
		data: SuperValidated<Infer<typeof sosFormSchema>>;
		/** Envoyé : la page affiche l'écran de remerciement */
		onSuccess?: () => void;
	} = $props();

	// Le navigateur peut préremplir les champs (contact : l'adresse saisie est celle du chat, pas de la personne)
	setAutofill('contact');

	// superForm ne doit recevoir que les données de DÉPART : il gère ensuite son propre état
	// svelte-ignore state_referenced_locally
	const form = superForm(data, {
		validators: zod4Client(sosFormSchema),

		onResult({ result }) {
			if (result.type === 'success') {
				draft.clear();
				form.reset();
				clearPosition();
				seenSince = '';
				step = 1;
				onSuccess?.();
			}

			if (result.type === 'failure') {
				// Erreur du serveur : on affiche l'étape concernée (sinon, l'erreur serait cachée)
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
	const draft = keepDraft('sos', formData);

	// ===== Les étapes =====
	const STEPS = ['Le chat', 'Où', 'Vous'];
	const stepSchemas = [
		sosFormSchema.pick({
			alertType: true,
			catCount: true,
			danger: true,
			seenSince: true,
			approachable: true,
			description: true
		}),
		sosFormSchema.pick({ address: true, city: true, postalCode: true }),
		sosFormSchema.pick({ firstName: true, lastName: true, phone: true, email: true })
	];
	let step = $state(1);

	function validateCurrentStep(): boolean {
		const result = stepSchemas[step - 1].safeParse(get(formData));
		if (result.success) return true;
		const fieldErrors = zodFieldErrors(result.error) as Record<string, string[]>;
		errors.update(($e) => ({ ...$e, ...fieldErrors }));
		toast.error('Corrigez les champs signalés en rouge');
		void focusFirstError();
		return false;
	}

	function nextStep() {
		if (validateCurrentStep() && step < STEPS.length) step++;
	}

	function prevStep() {
		if (step > 1) step--;
	}

	function goToFirstStepWithError(fieldErrors: Record<string, unknown>) {
		const index = stepSchemas.findIndex((schema) =>
			Object.keys(schema.shape).some((field) => fieldErrors[field])
		);
		if (index !== -1) step = index + 1;
	}

	const toOptions = <K extends string>(labels: Record<K, string>) =>
		(Object.keys(labels) as K[]).map((value) => ({ value, label: labels[value] }));
	const ALERT_OPTIONS = SOS_ALERT_TYPE_OPTIONS as { value: SosAlertType; label: string }[];
	const COUNT_OPTIONS = toOptions<SosCatCount>(SOS_CAT_COUNT_SHORT);
	const DANGER_OPTIONS = toOptions<SosDanger>(SOS_DANGER_SHORT);
	const APPROACH_OPTIONS = [
		{ value: 'yes' as const, label: 'Oui' },
		{ value: 'no' as const, label: 'Non' }
	];
	const SEEN_OPTIONS = [{ value: '', label: 'Je ne sais pas' }, ...SOS_SEEN_SINCE_OPTIONS];

	// « Depuis quand ? » : une liste (SelectField travaille en texte ; vide = pas de réponse)
	let seenSince = $state('');
	$effect(() => {
		$formData.seenSince = (seenSince || undefined) as never;
	});

	// ===== « Utiliser ma position » : le GPS du téléphone, puis l'adresse proposée =====
	let locating = $state(false);
	let positionMessage = $state('');
	let positionError = $state('');

	function clearPosition() {
		$formData.latitude = undefined;
		$formData.longitude = undefined;
		positionMessage = '';
		positionError = '';
	}

	/** L'adresse de la position (service de l'IGN) : seulement les champs encore vides */
	async function fillAddressFrom(latitude: number, longitude: number) {
		try {
			const response = await fetch(
				`https://data.geopf.fr/geocodage/reverse?lat=${latitude}&lon=${longitude}&limit=1&index=address`
			);
			if (!response.ok) return;
			const found = (await response.json())?.features?.[0]?.properties;
			if (!found) return;
			if (!$formData.address && found.name) $formData.address = found.name;
			if (!$formData.city && found.city) $formData.city = found.city;
			if (!$formData.postalCode && found.postcode) $formData.postalCode = found.postcode;
		} catch {
			// Pas d'adresse proposée : la position suffit, la personne écrit l'adresse
		}
	}

	function useMyPosition() {
		positionError = '';
		if (!('geolocation' in navigator)) {
			positionError = 'Votre appareil ne donne pas sa position : écrivez l’adresse.';
			return;
		}
		locating = true;
		navigator.geolocation.getCurrentPosition(
			async ({ coords }) => {
				// 6 décimales : environ 10 cm, largement assez
				const latitude = Math.round(coords.latitude * 1e6) / 1e6;
				const longitude = Math.round(coords.longitude * 1e6) / 1e6;
				$formData.latitude = latitude;
				$formData.longitude = longitude;
				const meters = Math.round(coords.accuracy);
				positionMessage =
					meters > 0 && meters < 1000
						? `Position enregistrée, à environ ${meters} m près`
						: 'Position enregistrée';
				await fillAddressFrom(latitude, longitude);
				locating = false;
			},
			(error) => {
				locating = false;
				positionError =
					error.code === error.PERMISSION_DENIED
						? 'Vous n’avez pas autorisé la position : écrivez l’adresse.'
						: 'Position introuvable : écrivez l’adresse.';
			},
			{ enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }
		);
	}

	const hasPosition = $derived(
		$formData.latitude !== undefined && $formData.longitude !== undefined
	);
</script>

<form method="POST" action="?/sos" use:enhance class="grid gap-6">
	<!-- Anti-spam : pot de miel + délai de remplissage (vérifiés par le serveur) -->
	<SpamTrap idPrefix="sos" />
	<FormSteps steps={STEPS} current={step} />

	<!-- ===== 1. LE CHAT ===== -->
	<div class:hidden={step !== 1} class="grid gap-6">
		<RequiredLegend />
		<ChoiceChips
			id="sos-alert-type"
			variant="tiles"
			name="alertType"
			label="Que se passe-t-il ?"
			options={ALERT_OPTIONS}
			bind:value={$formData.alertType}
			error={$errors.alertType?.[0]}
			required
		/>
		<ChoiceChips
			id="sos-danger"
			variant="segmented"
			name="danger"
			label="Est-il en danger immédiat ?"
			options={DANGER_OPTIONS}
			bind:value={$formData.danger}
			error={$errors.danger?.[0]}
			required
		/>
		<ChoiceChips
			id="sos-cat-count"
			variant="segmented"
			name="catCount"
			label="Combien de chats ?"
			options={COUNT_OPTIONS}
			bind:value={$formData.catCount}
			error={$errors.catCount?.[0]}
			required
		/>
		<TextareaField
			id="description"
			name="description"
			label="Décrivez la situation"
			hint="Son état, où il se cache, s’il est blessé…"
			emphasis
			placeholder="ex. : il boite et se cache sous une voiture"
			bind:value={$formData.description}
			error={$errors.description?.[0]}
			required
		/>
		<!-- Le facultatif, replié : l'écran reste léger (maquette A) -->
		<details class="group rounded-2xl border border-dashed border-border p-4">
			<summary class="cursor-pointer text-sm font-semibold">Plus de détails (facultatif)</summary>
			<div class="mt-4 grid gap-4 sm:grid-cols-2">
				<SelectField
					id="sos-seen-since"
					name="seenSince"
					label="Depuis quand ?"
					options={SEEN_OPTIONS}
					bind:value={seenSince}
					placeholder="Je ne sais pas"
					size="sm"
				/>
				<ChoiceChips
					id="sos-approachable"
					variant="segmented"
					name="approachable"
					label="Pouvez-vous l’approcher ?"
					options={APPROACH_OPTIONS}
					bind:value={$formData.approachable}
				/>
			</div>
		</details>
	</div>

	<!-- ===== 2. OÙ ===== -->
	<div class:hidden={step !== 2} class="grid gap-4">
		<!-- La position du téléphone : la carte des bénévoles est bien plus précise qu'avec une adresse -->
		{#if hasPosition}
			<input type="hidden" name="latitude" value={$formData.latitude} />
			<input type="hidden" name="longitude" value={$formData.longitude} />
			<p
				class="flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900"
				role="status"
			>
				<Check class="size-4 shrink-0" aria-hidden="true" />
				<span class="flex-1">{positionMessage}</span>
				<button
					type="button"
					class="rounded p-1 hover:bg-emerald-100"
					onclick={clearPosition}
					aria-label="Retirer la position"
				>
					<X class="size-4" />
				</button>
			</p>
		{:else}
			<div class="grid gap-2">
				<Button
					type="button"
					variant="outline"
					size="lg"
					class="rounded-full border-2 border-primary font-bold text-primary-text"
					onclick={useMyPosition}
					disabled={locating}
				>
					{#if locating}<LoaderCircle class="size-4 animate-spin" />{:else}<LocateFixed
							class="size-4"
						/>{/if}
					Je suis à côté : utiliser ma position
				</Button>
				{#if positionError}
					<p class="text-xs text-amber-700" role="alert">{positionError}</p>
				{:else}
					<p class="flex items-center gap-3 text-xs text-muted-foreground">
						<span class="h-px flex-1 bg-border"></span>ou écrivez l’adresse<span
							class="h-px flex-1 bg-border"
						></span>
					</p>
				{/if}
			</div>
		{/if}

		<InputField
			id="address"
			emphasis
			name="address"
			label="Rue ou lieu"
			placeholder="ex. : parking du Leclerc"
			bind:value={$formData.address}
			error={$errors.address?.[0]}
			required
		/>
		<div class="grid grid-cols-[3fr_2fr] gap-4">
			<InputField
				id="city"
				emphasis
				name="city"
				label="Ville"
				placeholder="ex. : Montpellier"
				bind:value={$formData.city}
				error={$errors.city?.[0]}
				required
			/>
			<InputField
				id="postalCode"
				emphasis
				name="postalCode"
				label="Code postal"
				placeholder="ex. : 34000"
				bind:value={$formData.postalCode}
				error={$errors.postalCode?.[0]}
				required
			/>
		</div>
	</div>

	<!-- ===== 3. VOUS ===== -->
	<div class:hidden={step !== 3} class="grid gap-4">
		<div class="grid grid-cols-2 gap-4">
			<InputField
				id="firstName"
				emphasis
				name="firstName"
				label="Prénom"
				bind:value={$formData.firstName}
				error={$errors.firstName?.[0]}
				required
			/>
			<InputField
				id="lastName"
				emphasis
				name="lastName"
				label="Nom"
				bind:value={$formData.lastName}
				error={$errors.lastName?.[0]}
				required
			/>
		</div>
		<InputField
			id="phone"
			emphasis
			name="phone"
			label="Téléphone"
			type="tel"
			placeholder="ex. : 06 12 34 56 78"
			bind:value={$formData.phone}
			error={$errors.phone?.[0]}
			required
		/>
		<InputField
			id="email"
			emphasis
			name="email"
			label="Email"
			type="email"
			bind:value={$formData.email}
			error={$errors.email?.[0]}
			required
		/>
		<p class="flex items-start gap-2 text-xs text-muted-foreground">
			<Lock class="mt-px size-3.5 shrink-0" aria-hidden="true" />
			Vos coordonnées servent seulement à vous recontacter pour ce signalement. Elles ne sont vues que
			par les bénévoles qui s’en occupent.
		</p>
	</div>

	<FormStepNav
		{step}
		steps={STEPS}
		submitLabel="Envoyer le signalement"
		submitting={$delayed}
		onPrev={prevStep}
		onNext={nextStep}
	/>
</form>
