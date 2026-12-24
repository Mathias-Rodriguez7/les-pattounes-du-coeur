<script lang="ts">
	import FormPrivacyNotice from './FormPrivacyNotice.svelte';
	import { keepDraft } from '#lib/forms/draft.ts';
	import { toast } from 'svelte-sonner';
	import { setAutofill } from '#lib/forms/autofill.ts';
	import { type SuperValidated, type Infer, superForm } from 'sveltekit-superforms';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import { format } from 'date-fns';
	import { lostCatFormSchema } from '#lib/schemas/formShema/lostCatForm.ts';
	import InputField from '#lib/components/fields/InputField.svelte';
	import TextareaField from '#lib/components/fields/TextareaField.svelte';
	import DatePicker from '#lib/components/fields/DatePicker.svelte';
	import RequiredLegend from '#lib/components/fields/RequiredLegend.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { LoaderCircle, Lock } from '@lucide/svelte';
	import SpamTrap from '#lib/components/forms/SpamTrap.svelte';

	// « J'ai perdu mon chat » : un message aux Pattounes (rien n'est enregistré dans l'outil),
	// puis l'écran « Et maintenant ? » avec les liens I-CAD et Pet Alert
	let {
		data,
		onSuccess
	}: {
		data: SuperValidated<Infer<typeof lostCatFormSchema>>;
		onSuccess?: () => void;
	} = $props();

	// Le navigateur peut préremplir les champs (contact : l'adresse saisie est celle du chat, pas de la personne)
	setAutofill('contact');

	// svelte-ignore state_referenced_locally
	const form = superForm(data, {
		validators: zod4Client(lostCatFormSchema),
		onResult({ result }) {
			if (result.type === 'success') {
				draft.clear();
				form.reset();
				lostAt = undefined;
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
	const draft = keepDraft('chat-perdu', formData, (data) => {
		if (data.lostAt) lostAt = new Date(String(data.lostAt));
	});

	// DatePicker manipule un Date, le schéma attend 'AAAA-MM-JJ' (format : sans décalage de fuseau)
	let lostAt = $state<Date | undefined>(undefined);
	function onLostAtSelect(date: Date) {
		lostAt = date;
		$formData.lostAt = format(date, 'yyyy-MM-dd');
	}
</script>

<form method="POST" action="?/lostCat" use:enhance class="grid gap-5">
	<!-- Anti-spam : pot de miel + délai de remplissage (vérifiés par le serveur) -->
	<SpamTrap idPrefix="lost" />
	<RequiredLegend />

	<section class="grid gap-4" aria-labelledby="lost-part-cat">
		<h3 id="lost-part-cat" class="text-sm font-semibold text-muted-foreground">Votre chat</h3>
		<div class="grid gap-4 sm:grid-cols-2">
			<InputField
				id="lost-cat-name"
				name="catName"
				label="Son nom"
				bind:value={$formData.catName}
				error={$errors.catName?.[0]}
				size="sm"
			/>
			<!-- Le DatePicker envoie lui-même la date (champ caché « lostAt ») -->
			<DatePicker
				name="lostAt"
				label="Perdu le"
				required
				value={lostAt}
				onSelect={onLostAtSelect}
				error={$errors.lostAt?.[0]}
			/>
		</div>
		<TextareaField
			id="lost-description"
			name="description"
			label="À quoi ressemble-t-il ?"
			placeholder="Couleur, poil, taille, collier, signes particuliers…"
			bind:value={$formData.description}
			error={$errors.description?.[0]}
			required
		/>
		<InputField
			id="lost-identification"
			name="identification"
			label="Numéro de puce ou de tatouage"
			placeholder="Si vous le connaissez"
			bind:value={$formData.identification}
			error={$errors.identification?.[0]}
			size="sm"
		/>
	</section>

	<section class="grid gap-4 border-t border-border pt-4" aria-labelledby="lost-part-where">
		<h3 id="lost-part-where" class="text-sm font-semibold text-muted-foreground">
			Où l’avez-vous perdu ?
		</h3>
		<div class="grid grid-cols-2 gap-4">
			<InputField
				id="lost-city"
				name="city"
				label="Ville"
				placeholder="ex. : Montpellier"
				bind:value={$formData.city}
				error={$errors.city?.[0]}
				required
				size="sm"
			/>
			<InputField
				id="lost-postal-code"
				name="postalCode"
				label="Code postal"
				placeholder="ex. : 34000"
				bind:value={$formData.postalCode}
				error={$errors.postalCode?.[0]}
				required
				size="sm"
			/>
		</div>
	</section>

	<section class="grid gap-4 border-t border-border pt-4" aria-labelledby="lost-part-you">
		<h3 id="lost-part-you" class="text-sm font-semibold text-muted-foreground">Vous</h3>
		<div class="grid grid-cols-2 gap-4">
			<InputField
				id="lost-first-name"
				name="firstName"
				label="Prénom"
				bind:value={$formData.firstName}
				error={$errors.firstName?.[0]}
				required
				size="sm"
			/>
			<InputField
				id="lost-last-name"
				name="lastName"
				label="Nom"
				bind:value={$formData.lastName}
				error={$errors.lastName?.[0]}
				required
				size="sm"
			/>
			<InputField
				id="lost-phone"
				name="phone"
				label="Téléphone"
				type="tel"
				placeholder="ex. : 06 12 34 56 78"
				bind:value={$formData.phone}
				error={$errors.phone?.[0]}
				required
				size="sm"
			/>
			<InputField
				id="lost-email"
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
			Vos coordonnées servent seulement à vous prévenir si votre chat nous est signalé.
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
