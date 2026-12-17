<script lang="ts">
	import { Separator } from '#lib/components/ui/separator/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { LoaderCircle } from '@lucide/svelte';
	import { enhance } from '$app/forms';
	import InputField from '#lib/components/fields/InputField.svelte';
	import TextareaField from '#lib/components/fields/TextareaField.svelte';
	import SelectField from '#lib/components/fields/SelectField.svelte';
	import type { OrgDuty, OrgPoleRow } from '#lib/organigramme/build.ts';
	import { ORG_DUTY_SECTION } from '#lib/constants/organigramme.ts';
	import OrgIconPicker from './OrgIconPicker.svelte';
	import OrgPeopleEditor from './OrgPeopleEditor.svelte';
	import OrgDeleteForm from './OrgDeleteForm.svelte';
	import { orgSubmit } from './submit.ts';

	// Ajouter (duty = null) ou modifier une carte de la vue Fonctionnement. Les champs dépendent
	// de la section : une demande pointe vers une étape, une étape dit qui agit et ce qu'on fait,
	// une tuile « En soutien » liste des noms (Instagram, Almo…).
	type Section = 'ENTRY' | 'STEP' | 'SUPPORT';
	interface Props {
		open: boolean;
		section: Section;
		duty: OrgDuty | null;
		poles: OrgPoleRow[];
		steps: OrgDuty[];
		choices: { id: string; name: string }[];
	}

	let { open = $bindable(), section, duty, poles, steps, choices }: Props = $props();

	const TEXTS: Record<Section, { noun: string; noteLabel: string; notePlaceholder: string }> = {
		ENTRY: {
			noun: 'la demande',
			noteLabel: 'Rediriger vers',
			notePlaceholder: 'Formulaire SOS du site'
		},
		STEP: { noun: 'l’étape', noteLabel: 'Qui, en texte libre', notePlaceholder: 'Mairie, ICAD…' },
		SUPPORT: {
			noun: 'la tuile',
			noteLabel: 'Sous-titre',
			notePlaceholder: 'Almo, Zoomalia, Lilo'
		}
	};
	const t = $derived(TEXTS[section]);

	let f = $state({
		title: '',
		icon: null as string | null,
		poleId: '',
		actor: '',
		detail: '',
		note: '',
		link: '',
		targetStepId: '',
		items: '',
		people: [] as string[]
	});
	let busy = $state(false);

	$effect(() => {
		if (!open) return;
		f = {
			title: duty?.title ?? '',
			icon: duty?.icon ?? null,
			poleId: duty?.pole?.id ?? '',
			actor: duty?.actor ?? '',
			detail: duty?.detail ?? '',
			note: duty?.note ?? '',
			link: duty?.link ?? '',
			targetStepId: duty?.targetStepId ?? '',
			items: duty?.items.join('\n') ?? '',
			people: duty?.people.map((p) => p.id) ?? []
		};
	});

	const poleOptions = $derived([
		{ value: '', label: 'Aucun (gris)' },
		...poles.map((pole) => ({ value: pole.id, label: pole.name }))
	]);
	const stepOptions = $derived([
		{ value: '', label: 'Aucune' },
		...steps.map((step, i) => ({ value: step.id, label: `${i + 1}. ${step.title}` }))
	]);
</script>

<Dialog.Root bind:open>
	<Dialog.Content class="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
		<Dialog.Header>
			<Dialog.Title>
				{duty ? `Modifier ${t.noun}` : `Ajouter ${t.noun}`}
			</Dialog.Title>
			<Dialog.Description>{ORG_DUTY_SECTION[section].label}</Dialog.Description>
		</Dialog.Header>

		<form
			id="duty-form"
			method="POST"
			action="?/saveDuty"
			use:enhance={orgSubmit(
				(v) => (busy = v),
				() => (open = false)
			)}
			class="grid gap-4"
		>
			{#if duty}<input type="hidden" name="dutyId" value={duty.id} />{/if}
			<input type="hidden" name="section" value={section} />

			<div class="grid gap-4 sm:grid-cols-2">
				<InputField id="duty-title" name="title" label="Titre" bind:value={f.title} required />
				<SelectField
					id="duty-pole"
					name="poleId"
					label="Pôle (la couleur)"
					options={poleOptions}
					bind:value={f.poleId}
					wrapperClass="space-y-2"
				/>
			</div>

			<OrgIconPicker bind:value={f.icon} />

			{#if section === 'STEP'}
				<InputField
					id="duty-actor"
					name="actor"
					label="Qui agit"
					placeholder="Bénévole du chat"
					bind:value={f.actor}
				/>
			{/if}

			<TextareaField
				id="duty-detail"
				name="detail"
				label="Explication"
				rows={2}
				bind:value={f.detail}
			/>

			{#if section !== 'ENTRY'}
				<TextareaField
					id="duty-items"
					name="items"
					label={section === 'STEP'
						? 'À faire dans l’outil (une action par ligne)'
						: 'Les noms, un par ligne (Instagram, Facebook… ont leur logo)'}
					rows={4}
					bind:value={f.items}
				/>
			{/if}

			<div class="grid gap-4 sm:grid-cols-2">
				<InputField
					id="duty-note"
					name="note"
					label={t.noteLabel}
					placeholder={t.notePlaceholder}
					bind:value={f.note}
				/>
				<InputField
					id="duty-link"
					name="link"
					label="Lien (page de l’outil ou site)"
					placeholder="/dashboard/sos"
					bind:value={f.link}
				/>
			</div>

			{#if section === 'ENTRY'}
				<SelectField
					id="duty-target"
					name="targetStepId"
					label="Arrive à l’étape"
					options={stepOptions}
					bind:value={f.targetStepId}
					wrapperClass="space-y-2"
				/>
			{/if}

			<OrgPeopleEditor bind:value={f.people} {choices} label="Personnes à contacter" />
		</form>

		<Separator />
		<div class="flex flex-wrap items-center justify-between gap-2">
			{#if duty}
				<OrgDeleteForm
					action="?/deleteDuty"
					id={duty.id}
					label="Supprimer"
					warning="Cette carte disparaît de la vue Fonctionnement."
					onDone={() => (open = false)}
				/>
			{:else}
				<span></span>
			{/if}
			<div class="flex gap-2">
				<Button type="button" variant="outline" onclick={() => (open = false)}>Annuler</Button>
				<Button type="submit" form="duty-form" disabled={busy}>
					{#if busy}<LoaderCircle class="size-4 animate-spin" />{/if}
					Enregistrer
				</Button>
			</div>
		</div>
	</Dialog.Content>
</Dialog.Root>
