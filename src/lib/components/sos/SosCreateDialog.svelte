<script lang="ts">
	import { Separator } from '#lib/components/ui/separator/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Button, buttonVariants } from '#lib/components/ui/button/index.ts';
	import { LoaderCircle, Plus } from '@lucide/svelte';
	import InputField from '#lib/components/fields/InputField.svelte';
	import SelectField from '#lib/components/fields/SelectField.svelte';
	import TextareaField from '#lib/components/fields/TextareaField.svelte';
	import DatePicker from '#lib/components/fields/DatePicker.svelte';
	import SosGpsField from './SosGpsField.svelte';
	import PersonAddressFields from '#lib/components/person/PersonAddressFields.svelte';
	import {
		SOS_CATEGORY_OPTIONS,
		SOS_CAT_COUNT_OPTIONS,
		SOS_DANGER_OPTIONS,
		SOS_MANUAL_SOURCE_OPTIONS
	} from '#lib/constants/sos.ts';
	import { enhance, type SubmitFunction } from '$app/forms';
	import { toast } from 'svelte-sonner';
	import { format } from 'date-fns';

	// Saisir à la main un SOS reçu par téléphone, mail… (ou un ancien SOS) :
	// comme ceux du site, il attend la validation d'une admin
	interface Props {
		/** Le nouveau SOS est créé : la page l'ouvre */
		onCreated?: (sosId: string) => void;
		/** Ouvert depuis l'extérieur (« + SOS » du dashboard) */
		open?: boolean;
		/** Pas la place à côté des onglets : le bouton devient un simple « + » */
		compact?: boolean;
	}

	let { onCreated, open = $bindable(false), compact = false }: Props = $props();
	let submitting = $state(false);
	let errors = $state<Record<string, string[] | undefined>>({});
	const error = (key: string) => errors[key]?.[0];

	let source = $state('PHONE');
	let reportedAt = $state<Date>(new Date());
	let firstName = $state('');
	let lastName = $state('');
	let phone = $state('');
	let email = $state('');
	let address = $state('');
	let city = $state('');
	let postalCode = $state('');
	let district = $state<string | null>(null);
	let latitude = $state<number | null>(null);
	let longitude = $state<number | null>(null);
	let category = $state('');
	let danger = $state('');
	let catCount = $state('');
	let description = $state('');

	$effect(() => {
		if (open) return;
		source = 'PHONE';
		reportedAt = new Date();
		firstName = '';
		lastName = '';
		phone = '';
		email = '';
		address = '';
		city = '';
		postalCode = '';
		district = null;
		latitude = null;
		longitude = null;
		category = '';
		danger = '';
		catCount = '';
		description = '';
		errors = {};
	});

	const handleEnhance: SubmitFunction = ({ formData }) => {
		// format() : la date locale, sans décalage de fuseau horaire
		formData.set('reportedAt', format(reportedAt, 'yyyy-MM-dd'));
		submitting = true;
		return async ({ result, update }) => {
			submitting = false;
			if (result.type === 'success') {
				toast.success(result.data?.message as string);
				open = false;
				await update();
				if (typeof result.data?.sosId === 'string') onCreated?.(result.data.sosId);
			} else if (result.type === 'failure') {
				errors = (result.data?.errors as Record<string, string[] | undefined>) ?? {};
				toast.error((result.data?.error as string) ?? 'Erreur');
			}
		};
	};
	import RequiredLegend from '#lib/components/fields/RequiredLegend.svelte';
</script>

<Dialog.Root bind:open>
	<Dialog.Trigger
		class="{buttonVariants({ size: 'sm' })} rounded-2xl"
		aria-label="Nouveau SOS"
		title="Nouveau SOS"
	>
		<Plus class="size-4" />
		{#if !compact}<span>Nouveau SOS</span>{/if}
	</Dialog.Trigger>
	<Dialog.Content size="lg">
		<Dialog.Header>
			<Dialog.Title>Nouveau SOS</Dialog.Title>
			<Dialog.Description>
				Un signalement reçu par téléphone ou par mail, ou un ancien SOS. Comme ceux envoyés depuis
				le site (qui arrivent tout seuls), il attend la validation d’une admin avant d’être proposé
				aux bénévoles.
			</Dialog.Description>
		</Dialog.Header>
		<RequiredLegend class="-mt-3" />

		<form method="POST" action="?/createSos" use:enhance={handleEnhance} class="grid gap-4">
			<div class="grid gap-4 sm:grid-cols-2">
				<SelectField
					id="sos-source"
					name="source"
					label="Reçu par"
					options={SOS_MANUAL_SOURCE_OPTIONS}
					bind:value={source}
				/>
				<DatePicker
					name="reportedAt"
					label="Date du SOS"
					value={reportedAt}
					onSelect={(d) => (reportedAt = d)}
					error={error('reportedAt')}
				/>
				<InputField
					id="sos-first-name"
					name="reporterFirstName"
					label="Prénom de la personne"
					bind:value={firstName}
					error={error('reporterFirstName')}
					required
				/>
				<InputField
					id="sos-last-name"
					name="reporterLastName"
					label="Nom"
					bind:value={lastName}
					error={error('reporterLastName')}
					required
				/>
				<InputField
					id="sos-phone"
					name="reporterPhone"
					label="Téléphone"
					bind:value={phone}
					error={error('reporterPhone')}
				/>
				<InputField
					id="sos-email"
					name="reporterEmail"
					label="Email"
					type="email"
					bind:value={email}
					error={error('reporterEmail')}
				/>
			</div>

			<!-- Le lieu : la même carte qu'une adresse de profil, mais rien d'obligatoire -->
			<PersonAddressFields
				bind:address
				bind:city
				bind:postalCode
				bind:district
				required={false}
				title="Le lieu"
				streetLabel="Rue ou lieu"
				idPrefix="sos-new-"
				errors={{
					address: error('address'),
					city: error('city'),
					postalCode: error('postalCode')
				}}
			/>
			<SosGpsField bind:latitude bind:longitude error={error('latitude')} />

			<SelectField
				id="sos-category"
				name="category"
				label="Catégorie (vous pourrez la choisir plus tard)"
				options={SOS_CATEGORY_OPTIONS}
				bind:value={category}
				placeholder="À choisir"
			/>
			<!-- Pour trier : les mêmes questions que le formulaire du site (facultatives ici) -->
			<div class="grid gap-4 sm:grid-cols-2">
				<SelectField
					id="sos-danger"
					name="danger"
					label="Danger immédiat"
					options={SOS_DANGER_OPTIONS}
					bind:value={danger}
					placeholder="Non renseigné"
				/>
				<SelectField
					id="sos-cat-count"
					name="catCount"
					label="Nombre de chats"
					options={SOS_CAT_COUNT_OPTIONS}
					bind:value={catCount}
					placeholder="Non renseigné"
				/>
			</div>
			<TextareaField
				id="sos-description"
				name="description"
				label="Situation"
				placeholder="Ce que la personne a décrit…"
				bind:value={description}
				error={error('description')}
			/>

			<!-- Collé en bas : toujours visible, même en faisant défiler -->
			<div
				class="sticky -bottom-6 z-10 -mx-6 -mb-6 flex justify-end gap-2 bg-popover/95 px-6 py-4 backdrop-blur"
			>
				<!-- Le trait du haut : le Separator de shadcn (posé sur le bord de la barre collée) -->
				<Separator class="absolute inset-x-0 top-0" />
				<Button
					type="button"
					variant="outline"
					onclick={() => (open = false)}
					disabled={submitting}
				>
					Annuler
				</Button>
				<Button type="submit" disabled={submitting}>
					{#if submitting}<LoaderCircle class="size-4 animate-spin" />{/if}
					Enregistrer
				</Button>
			</div>
		</form>
	</Dialog.Content>
</Dialog.Root>
