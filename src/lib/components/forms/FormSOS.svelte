<script lang="ts">
	import { toast } from 'svelte-sonner';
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

	// Le formulaire SOS du site public, en trois parties : ce que la personne voit, où, et elle.
	// Envoyé : la fenêtre affiche « Et maintenant ? » (onSuccess) et un mail de confirmation part.
	let {
		data,
		onSuccess
	}: {
		data: SuperValidated<Infer<typeof sosFormSchema>>;
		/** Envoyé : la page affiche l'écran de remerciement */
		onSuccess?: () => void;
	} = $props();

	// superForm ne doit recevoir que les données de DÉPART : il gère ensuite son propre état
	// svelte-ignore state_referenced_locally
	const form = superForm(data, {
		validators: zod4Client(sosFormSchema),

		onResult({ result }) {
			if (result.type === 'success') {
				form.reset();
				clearPosition();
				onSuccess?.();
			}

			if (result.type === 'failure') {
				toast.error(
					result.status === 400
						? 'Corrigez les champs signalés en rouge'
						: ((result.data?.message as string) ?? "Une erreur s'est produite")
				);
			}
		}
	});

	const { form: formData, enhance, errors, delayed } = form;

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

<form method="POST" action="?/sos" use:enhance class="grid gap-5">
	<RequiredLegend />
	<!-- Anti-spam : invisible et hors du parcours clavier pour les humains, les robots le remplissent.
	     style (et non une classe) : ce champ ne doit JAMAIS redevenir visible -->
	<div
		style="position: absolute; left: -9999px; width: 1px; height: 1px; overflow: hidden;"
		aria-hidden="true"
	>
		<label for="sos-website">Site web</label>
		<input
			id="sos-website"
			name="website"
			type="text"
			tabindex="-1"
			autocomplete="off"
			bind:value={$formData.website}
		/>
	</div>

	<!-- ===== CE QUE VOUS VOYEZ ===== -->
	<section class="grid gap-4" aria-labelledby="sos-part-what">
		<h3 id="sos-part-what" class="text-sm font-semibold text-muted-foreground">
			Ce que vous voyez
		</h3>
		<ChoiceChips
			id="sos-alert-type"
			name="alertType"
			label="Type de signalement"
			options={ALERT_OPTIONS}
			bind:value={$formData.alertType}
			error={$errors.alertType?.[0]}
			required
		/>
		<div class="grid gap-4 sm:grid-cols-2">
			<ChoiceChips
				id="sos-cat-count"
				name="catCount"
				label="Combien de chats ?"
				options={COUNT_OPTIONS}
				bind:value={$formData.catCount}
				error={$errors.catCount?.[0]}
				required
			/>
			<ChoiceChips
				id="sos-danger"
				name="danger"
				label="En danger immédiat ?"
				options={DANGER_OPTIONS}
				bind:value={$formData.danger}
				error={$errors.danger?.[0]}
				required
			/>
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
				name="approachable"
				label="Pouvez-vous l'approcher ?"
				options={APPROACH_OPTIONS}
				bind:value={$formData.approachable}
			/>
		</div>
		<TextareaField
			id="description"
			name="description"
			label="Décrivez la situation"
			placeholder="Ce que vous voyez, l'état du chat, où il se cache…"
			bind:value={$formData.description}
			error={$errors.description?.[0]}
			required
		/>
	</section>

	<!-- ===== OÙ ===== -->
	<section class="grid gap-4 border-t border-border pt-4" aria-labelledby="sos-part-where">
		<h3 id="sos-part-where" class="text-sm font-semibold text-muted-foreground">Où</h3>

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
			<div class="grid gap-1">
				<Button type="button" variant="outline" onclick={useMyPosition} disabled={locating}>
					{#if locating}<LoaderCircle class="size-4 animate-spin" />{:else}<LocateFixed
							class="size-4"
						/>{/if}
					Utiliser ma position actuelle
				</Button>
				{#if positionError}
					<p class="text-xs text-amber-700" role="alert">{positionError}</p>
				{:else}
					<p class="text-center text-xs text-muted-foreground">
						Si vous êtes à côté du chat. Sinon, écrivez l'adresse :
					</p>
				{/if}
			</div>
		{/if}

		<InputField
			id="address"
			name="address"
			label="Rue ou lieu"
			placeholder="Rue ou lieu (ex : parking du Leclerc)"
			bind:value={$formData.address}
			error={$errors.address?.[0]}
			required
			size="sm"
		/>
		<div class="grid grid-cols-2 gap-4">
			<InputField
				id="city"
				name="city"
				label="Ville"
				placeholder="Montpellier"
				bind:value={$formData.city}
				error={$errors.city?.[0]}
				required
				size="sm"
			/>
			<InputField
				id="postalCode"
				name="postalCode"
				label="Code postal"
				placeholder="34000"
				bind:value={$formData.postalCode}
				error={$errors.postalCode?.[0]}
				required
				size="sm"
			/>
		</div>
	</section>

	<!-- ===== VOUS ===== -->
	<section class="grid gap-4 border-t border-border pt-4" aria-labelledby="sos-part-you">
		<h3 id="sos-part-you" class="text-sm font-semibold text-muted-foreground">Vous</h3>
		<div class="grid grid-cols-2 gap-4">
			<InputField
				id="firstName"
				name="firstName"
				label="Prénom"
				bind:value={$formData.firstName}
				error={$errors.firstName?.[0]}
				required
				size="sm"
			/>
			<InputField
				id="lastName"
				name="lastName"
				label="Nom"
				bind:value={$formData.lastName}
				error={$errors.lastName?.[0]}
				required
				size="sm"
			/>
			<InputField
				id="phone"
				name="phone"
				label="Téléphone"
				type="tel"
				placeholder="06 12 34 56 78"
				bind:value={$formData.phone}
				error={$errors.phone?.[0]}
				required
				size="sm"
			/>
			<InputField
				id="email"
				name="email"
				label="Email"
				type="email"
				bind:value={$formData.email}
				error={$errors.email?.[0]}
				required
				size="sm"
			/>
		</div>
		<p class="flex items-start gap-2 text-xs text-muted-foreground">
			<Lock class="mt-px size-3.5 shrink-0" aria-hidden="true" />
			Vos coordonnées servent seulement à vous recontacter pour ce signalement. Elles ne sont vues que
			par les bénévoles qui s'en occupent.
		</p>
	</section>

	<div class="flex justify-end">
		<Button type="submit" disabled={$delayed}>
			{#if $delayed}<LoaderCircle class="size-4 animate-spin" /> Envoi…{:else}Envoyer le signalement{/if}
		</Button>
	</div>
</form>
