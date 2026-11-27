<script lang="ts">
	import { Button } from '#lib/components/ui/button/index.ts';
	import SelectField from '#lib/components/fields/SelectField.svelte';
	import TextareaField from '#lib/components/fields/TextareaField.svelte';
	import PersonAddressFields from '#lib/components/person/PersonAddressFields.svelte';
	import SectionCard from '#lib/components/cards/SectionCard.svelte';
	import SosGpsField from './SosGpsField.svelte';
	import InputField from '#lib/components/fields/InputField.svelte';
	import DatePicker from '#lib/components/fields/DatePicker.svelte';
	import { format } from 'date-fns';
	import { LoaderCircle } from '@lucide/svelte';
	import {
		SOS_APPROACHABLE_OPTIONS,
		SOS_CATEGORY_OPTIONS,
		SOS_CAT_COUNT_OPTIONS,
		SOS_DANGER_OPTIONS,
		SOS_SEEN_SINCE_OPTIONS
	} from '#lib/constants/sos.ts';
	import { autoSosTitle } from '#lib/sos/display.ts';
	import type { SosView } from '#lib/server/sos/queries.ts';
	import { enhance, type SubmitFunction } from '$app/forms';
	import { toast } from 'svelte-sonner';

	// Modifier un SOS : le titre et la date, le signalement (catégorie, situation), le lieu
	// (adresse + GPS). Les personnes qui signalent se modifient dans leur carte (SosReporters).
	// Affiché à la place des cartes du panneau (même principe que la fiche d'une FA)
	interface Props {
		sos: SosView;
		/** Enregistré ou annulé : le panneau revient en lecture */
		onDone: () => void;
	}

	let { sos, onDone }: Props = $props();

	// Les valeurs de départ : celles du SOS au moment d'ouvrir le formulaire
	// svelte-ignore state_referenced_locally
	let reportedAt = $state<Date>(new Date(sos.reportedAt));
	// svelte-ignore state_referenced_locally
	let title = $state(sos.title ?? '');
	// svelte-ignore state_referenced_locally
	let category = $state(sos.category ?? '');
	// svelte-ignore state_referenced_locally
	let danger = $state<string>(sos.danger ?? '');
	// svelte-ignore state_referenced_locally
	let catCount = $state<string>(sos.catCount ?? '');
	// svelte-ignore state_referenced_locally
	let seenSince = $state<string>(sos.seenSince ?? '');
	// svelte-ignore state_referenced_locally
	let approachable = $state(sos.approachable === null ? '' : String(sos.approachable));
	// svelte-ignore state_referenced_locally
	let address = $state(sos.address ?? '');
	// svelte-ignore state_referenced_locally
	let city = $state(sos.city ?? '');
	// svelte-ignore state_referenced_locally
	let postalCode = $state(sos.postalCode ?? '');
	// svelte-ignore state_referenced_locally
	let district = $state<string | null>(sos.district ?? null);
	// svelte-ignore state_referenced_locally
	let latitude = $state<number | null>(sos.latitude);
	// svelte-ignore state_referenced_locally
	let longitude = $state<number | null>(sos.longitude);
	// svelte-ignore state_referenced_locally
	let description = $state(sos.description ?? '');

	// Le titre automatique, recalculé quand on change l'adresse : affiché en exemple dans le champ
	const autoTitle = $derived(autoSosTitle({ address, city, district, reportedAt }));

	let saving = $state(false);
	let errors = $state<Record<string, string[] | undefined>>({});

	const error = (key: string) => errors[key]?.[0];

	const handleEnhance: SubmitFunction = ({ formData }) => {
		// format() : la date locale, sans décalage de fuseau horaire
		formData.set('reportedAt', format(reportedAt, 'yyyy-MM-dd'));
		saving = true;
		return async ({ result, update }) => {
			saving = false;
			if (result.type === 'success') {
				toast.success(result.data?.message as string);
				await update({ reset: false });
				onDone();
			} else if (result.type === 'failure') {
				errors = (result.data?.errors as Record<string, string[] | undefined>) ?? {};
				toast.error((result.data?.error as string) ?? 'Erreur');
			}
		};
	};
	import RequiredLegend from '#lib/components/fields/RequiredLegend.svelte';
</script>

<form method="POST" action="?/updateSos" use:enhance={handleEnhance} class="grid gap-4">
	<RequiredLegend />
	<input type="hidden" name="sosId" value={sos.id} />

	<!-- Le titre (vide : il suit l'adresse) et la date du SOS -->
	<SectionCard icon="pencil" title="Le titre et la date" color="rose">
		<div class="grid gap-4 @lg:grid-cols-[minmax(0,1fr)_auto]">
			<div class="grid gap-1">
				<InputField
					id="sos-edit-title"
					name="title"
					label="Titre"
					bind:value={title}
					placeholder={autoTitle}
					error={error('title')}
					size="sm"
				/>
				<p class="text-xs text-muted-foreground">Laissez vide : le titre suit l'adresse.</p>
			</div>
			<DatePicker
				name="reportedAt"
				label="Date du SOS"
				value={reportedAt}
				onSelect={(d) => (reportedAt = d)}
				error={error('reportedAt')}
			/>
		</div>
	</SectionCard>

	<SectionCard icon="note" title="Le signalement" color="amber">
		<div class="grid gap-4">
			<SelectField
				id="sos-edit-category"
				name="category"
				label="Catégorie"
				options={SOS_CATEGORY_OPTIONS}
				bind:value={category}
				placeholder="À choisir"
				class="w-full @lg:w-64"
			/>
			<!-- Ce qui aide à trier : vide = on ne sait pas -->
			<div class="grid gap-4 @lg:grid-cols-2">
				<SelectField
					id="sos-edit-danger"
					name="danger"
					label="Danger immédiat"
					options={[{ value: '', label: 'Non renseigné' }, ...SOS_DANGER_OPTIONS]}
					bind:value={danger}
					placeholder="Non renseigné"
				/>
				<SelectField
					id="sos-edit-cat-count"
					name="catCount"
					label="Nombre de chats"
					options={[{ value: '', label: 'Non renseigné' }, ...SOS_CAT_COUNT_OPTIONS]}
					bind:value={catCount}
					placeholder="Non renseigné"
				/>
				<SelectField
					id="sos-edit-seen-since"
					name="seenSince"
					label="Vu depuis"
					options={[{ value: '', label: 'Non renseigné' }, ...SOS_SEEN_SINCE_OPTIONS]}
					bind:value={seenSince}
					placeholder="Non renseigné"
				/>
				<SelectField
					id="sos-edit-approachable"
					name="approachable"
					label="Approchable"
					options={[{ value: '', label: 'Non renseigné' }, ...SOS_APPROACHABLE_OPTIONS]}
					bind:value={approachable}
					placeholder="Non renseigné"
				/>
			</div>
			<TextareaField
				id="sos-edit-description"
				name="description"
				label="Situation"
				bind:value={description}
				rows={4}
			/>
		</div>
	</SectionCard>

	<PersonAddressFields
		bind:address
		bind:city
		bind:postalCode
		bind:district
		required={false}
		title="Le lieu"
		streetLabel="Rue ou lieu"
		idPrefix="sos-edit-"
		errors={{
			address: errors.address?.[0],
			city: errors.city?.[0],
			postalCode: errors.postalCode?.[0]
		}}
	/>
	<SosGpsField bind:latitude bind:longitude error={errors.latitude?.[0]} />

	<div class="flex justify-end gap-2">
		<Button type="button" variant="outline" onclick={onDone} disabled={saving}>Annuler</Button>
		<Button type="submit" disabled={saving}>
			{#if saving}<LoaderCircle class="size-4 animate-spin" />{/if}
			Enregistrer
		</Button>
	</div>
</form>
