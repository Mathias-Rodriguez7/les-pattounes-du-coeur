<script lang="ts">
	import FormPrivacyNotice from './FormPrivacyNotice.svelte';
	import { keepDraft } from '#lib/forms/draft.ts';
	import { toast } from 'svelte-sonner';
	import { setAutofill } from '#lib/forms/autofill.ts';
	import { type SuperValidated, type Infer, superForm } from 'sveltekit-superforms';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import { materialDonationFormSchema } from '#lib/schemas/formShema/materialDonationForm.ts';
	import { MATERIAL_HANDOVER_OPTIONS } from '#lib/constants/donation.ts';
	import InputField from '#lib/components/fields/InputField.svelte';
	import TextareaField from '#lib/components/fields/TextareaField.svelte';
	import ChoiceChips from '#lib/components/fields/ChoiceChips.svelte';
	import RequiredLegend from '#lib/components/fields/RequiredLegend.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Separator } from '#lib/components/ui/separator/index.js';
	import { LoaderCircle, Lock } from '@lucide/svelte';
	import SpamTrap from '#lib/components/forms/SpamTrap.svelte';

	// « Donner du matériel » (page Nous soutenir) : un message aux Pattounes (rien n'est
	// enregistré dans l'outil), puis l'écran « Et maintenant ? »
	let {
		data,
		onSuccess
	}: {
		data: SuperValidated<Infer<typeof materialDonationFormSchema>>;
		onSuccess?: () => void;
	} = $props();

	// Le navigateur peut préremplir le nom, l'email et le téléphone
	setAutofill('contact');

	// svelte-ignore state_referenced_locally
	const form = superForm(data, {
		validators: zod4Client(materialDonationFormSchema),
		onResult({ result }) {
			if (result.type === 'success') {
				draft.clear();
				form.reset();
				onSuccess?.();
			}
			if (result.type === 'failure') {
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
	const draft = keepDraft('don-materiel', formData);
</script>

<form method="POST" action="?/materialDonation" use:enhance class="grid gap-5">
	<!-- Anti-spam : pot de miel + délai de remplissage (vérifiés par le serveur) -->
	<SpamTrap idPrefix="material" />
	<RequiredLegend />

	<section class="grid gap-4" aria-labelledby="material-part-items">
		<h3 id="material-part-items" class="text-sm font-semibold text-muted-foreground">Votre don</h3>
		<TextareaField
			id="material-items"
			name="items"
			label="Que souhaitez-vous donner ?"
			placeholder="ex. : 2 sacs de croquettes chaton, une caisse de transport, des plaids…"
			bind:value={$formData.items}
			error={$errors.items?.[0]}
			required
		/>
		<ChoiceChips
			id="material-handover"
			name="handover"
			label="Comment nous le remettre ?"
			options={[...MATERIAL_HANDOVER_OPTIONS]}
			bind:value={$formData.handover}
			error={$errors.handover?.[0]}
			required
		/>
		<InputField
			id="material-city"
			name="city"
			label="Votre ville"
			placeholder="ex. : Montpellier"
			bind:value={$formData.city}
			error={$errors.city?.[0]}
			required
			size="sm"
		/>
	</section>

	<Separator />

	<section class="grid gap-4" aria-labelledby="material-part-you">
		<h3 id="material-part-you" class="text-sm font-semibold text-muted-foreground">Vous</h3>
		<div class="grid grid-cols-2 gap-4">
			<InputField
				id="material-first-name"
				name="firstName"
				label="Prénom"
				bind:value={$formData.firstName}
				error={$errors.firstName?.[0]}
				required
				size="sm"
			/>
			<InputField
				id="material-last-name"
				name="lastName"
				label="Nom"
				bind:value={$formData.lastName}
				error={$errors.lastName?.[0]}
				required
				size="sm"
			/>
			<InputField
				id="material-email"
				name="email"
				label="Email"
				type="email"
				bind:value={$formData.email}
				error={$errors.email?.[0]}
				required
				size="sm"
			/>
			<InputField
				id="material-phone"
				name="phone"
				label="Téléphone"
				type="tel"
				placeholder="Facultatif"
				bind:value={$formData.phone}
				error={$errors.phone?.[0]}
				size="sm"
			/>
		</div>
		<p class="flex items-start gap-2 text-xs text-muted-foreground">
			<Lock class="mt-px size-3.5 shrink-0" aria-hidden="true" />
			Vos coordonnées servent seulement à organiser la remise de votre don.
		</p>
	</section>

	<!-- La ligne RGPD et le lien vers Confidentialité, juste avant l'envoi -->
	<FormPrivacyNotice />
	<div class="flex justify-end">
		<Button type="submit" disabled={$delayed}>
			{#if $delayed}<LoaderCircle class="size-4 animate-spin" /> Envoi…{:else}Envoyer{/if}
		</Button>
	</div>
</form>
