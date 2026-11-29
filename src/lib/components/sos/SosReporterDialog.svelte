<script lang="ts">
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { LoaderCircle } from '@lucide/svelte';
	import InputField from '#lib/components/fields/InputField.svelte';
	import SelectField from '#lib/components/fields/SelectField.svelte';
	import DatePicker from '#lib/components/fields/DatePicker.svelte';
	import RequiredLegend from '#lib/components/fields/RequiredLegend.svelte';
	import { SOS_SOURCE } from '#lib/constants/sos.ts';
	import type { SosView } from '#lib/server/sos/queries.ts';
	import { enhance, type SubmitFunction } from '$app/forms';
	import { toast } from 'svelte-sonner';
	import { format } from 'date-fns';

	// Ajouter une personne qui signale un SOS (reporter vide), ou la modifier
	interface Props {
		sosId: string;
		reporter: SosView['reporters'][number] | null;
		open: boolean;
	}

	let { sosId, reporter, open = $bindable(false) }: Props = $props();

	const SOURCE_OPTIONS = (Object.keys(SOS_SOURCE) as (keyof typeof SOS_SOURCE)[]).map((value) => ({
		value,
		label: SOS_SOURCE[value]
	}));

	let firstName = $state('');
	let lastName = $state('');
	let phone = $state('');
	let email = $state('');
	let source = $state('PHONE');
	let reportedAt = $state(new Date());
	let saving = $state(false);
	let errors = $state<Record<string, string[] | undefined>>({});
	const error = (key: string) => errors[key]?.[0];

	// À l'ouverture : les valeurs de la personne (modification), ou un formulaire vide
	$effect(() => {
		if (!open) return;
		firstName = reporter?.firstName ?? '';
		lastName = reporter?.lastName ?? '';
		phone = reporter?.phone ?? '';
		email = reporter?.email ?? '';
		source = reporter?.source ?? 'PHONE';
		reportedAt = reporter ? new Date(reporter.reportedAt) : new Date();
		errors = {};
	});

	const handleEnhance: SubmitFunction = ({ formData }) => {
		// format() : la date locale, sans décalage de fuseau horaire
		formData.set('reportedAt', format(reportedAt, 'yyyy-MM-dd'));
		saving = true;
		return async ({ result, update }) => {
			saving = false;
			if (result.type === 'success') {
				toast.success(result.data?.message as string);
				open = false;
				await update({ reset: false });
			} else if (result.type === 'failure') {
				errors = (result.data?.errors as Record<string, string[] | undefined>) ?? {};
				toast.error((result.data?.error as string) ?? 'Erreur');
			}
		};
	};
</script>

<Dialog.Root bind:open>
	<Dialog.Content class="sm:max-w-lg">
		<Dialog.Header>
			<Dialog.Title>
				{reporter ? 'Modifier la personne qui signale' : 'Ajouter une personne qui signale'}
			</Dialog.Title>
			<Dialog.Description>
				{reporter
					? 'Son contact reste visible seulement par les bénévoles qui traitent ce SOS.'
					: 'Une autre personne a signalé le même chat : elle rejoint ce SOS.'}
			</Dialog.Description>
		</Dialog.Header>
		<RequiredLegend class="-mt-3" />
		<form method="POST" action="?/saveSosReporter" use:enhance={handleEnhance} class="grid gap-4">
			<input type="hidden" name="sosId" value={sosId} />
			<input type="hidden" name="reporterId" value={reporter?.id ?? ''} />
			<div class="grid gap-4 sm:grid-cols-2">
				<InputField
					id="sos-reporter-first-name"
					name="reporterFirstName"
					label="Prénom"
					bind:value={firstName}
					error={error('reporterFirstName')}
					required
					size="sm"
				/>
				<InputField
					id="sos-reporter-last-name"
					name="reporterLastName"
					label="Nom"
					bind:value={lastName}
					error={error('reporterLastName')}
					required
					size="sm"
				/>
				<InputField
					id="sos-reporter-phone"
					name="reporterPhone"
					label="Téléphone"
					bind:value={phone}
					error={error('reporterPhone')}
					size="sm"
				/>
				<InputField
					id="sos-reporter-email"
					name="reporterEmail"
					label="Email"
					type="email"
					bind:value={email}
					error={error('reporterEmail')}
					size="sm"
				/>
				<SelectField
					id="sos-reporter-source"
					name="source"
					label="Reçu par"
					options={SOURCE_OPTIONS}
					bind:value={source}
				/>
				<DatePicker
					name="reportedAt"
					label="Date du signalement"
					value={reportedAt}
					onSelect={(d) => (reportedAt = d)}
					error={error('reportedAt')}
				/>
			</div>
			<p class="-mt-2 text-xs text-muted-foreground">Un téléphone ou un email est obligatoire.</p>
			<div class="flex justify-end gap-2">
				<Button type="button" variant="outline" onclick={() => (open = false)} disabled={saving}>
					Annuler
				</Button>
				<Button type="submit" disabled={saving}>
					{#if saving}<LoaderCircle class="size-4 animate-spin" />{/if}
					Enregistrer
				</Button>
			</div>
		</form>
	</Dialog.Content>
</Dialog.Root>
