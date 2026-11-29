<script lang="ts">
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Button, buttonVariants } from '#lib/components/ui/button/index.ts';
	import { Copy, LoaderCircle } from '@lucide/svelte';
	import SearchSelect from '#lib/components/fields/SearchSelect.svelte';
	import { choiceLabel, otherSosChoices } from './sosOptions.ts';
	import type { SosView } from '#lib/server/sos/queries.ts';
	import { enhance, type SubmitFunction } from '$app/forms';
	import { toast } from 'svelte-sonner';

	// « C'est le même SOS » (admin, à la validation) : ce SOS disparaît dans un autre. Ses
	// personnes qui signalent et sa description rejoignent l'autre SOS.
	interface Props {
		sos: SosView;
		allSos: SosView[];
		/** Fondu : la page ouvre le SOS qui l'a reçu */
		onMerged: (sosId: string) => void;
	}

	let { sos, allSos, onMerged }: Props = $props();

	let open = $state(false);
	let otherId = $state('');
	let submitting = $state(false);

	// Les SOS proches d'abord ; pas ceux classés sans suite
	const choices = $derived(otherSosChoices(sos, allSos, (other) => other.status !== 'DISMISSED'));
	const options = $derived(
		choices.map((choice) => ({ value: choice.sos.id, label: choiceLabel(choice) }))
	);

	$effect(() => {
		if (!open) otherId = '';
	});

	const handleEnhance: SubmitFunction = () => {
		submitting = true;
		return async ({ result, update }) => {
			submitting = false;
			if (result.type === 'success') {
				toast.success(result.data?.message as string);
				open = false;
				await update({ reset: false });
				if (typeof result.data?.sosId === 'string') onMerged(result.data.sosId);
			} else if (result.type === 'failure') {
				toast.error((result.data?.error as string) ?? 'Erreur');
			}
		};
	};
</script>

<Dialog.Root bind:open>
	<Dialog.Trigger class={buttonVariants({ variant: 'outline', size: 'sm' })}>
		<Copy class="size-4" /> C'est le même SOS…
	</Dialog.Trigger>
	<Dialog.Content class="sm:max-w-lg">
		<Dialog.Header>
			<Dialog.Title>C'est le même SOS</Dialog.Title>
			<Dialog.Description>
				Ce signalement s'ajoute au SOS choisi : la personne qui signale le rejoint, et sa
				description s'ajoute à la sienne. Ce SOS-ci disparaît.
			</Dialog.Description>
		</Dialog.Header>
		<form method="POST" action="?/mergeSos" use:enhance={handleEnhance} class="grid gap-4">
			<input type="hidden" name="sosId" value={sos.id} />
			<SearchSelect
				id="sos-merge-other"
				name="otherId"
				label="Le SOS qui existe déjà"
				{options}
				bind:value={otherId}
				placeholder="Choisir un SOS…"
				searchPlaceholder="Chercher une adresse, un titre…"
				empty="Aucun SOS trouvé"
			/>
			{#if choices.length > 0 && choices[0].distance !== null}
				<p class="-mt-2 text-xs text-muted-foreground">
					Les SOS proches (moins de 200 m) sont en tête de liste.
				</p>
			{/if}
			<div class="flex justify-end gap-2">
				<Button type="button" variant="outline" onclick={() => (open = false)}>Annuler</Button>
				<Button type="submit" disabled={!otherId || submitting}>
					{#if submitting}<LoaderCircle class="size-4 animate-spin" />{/if}
					Ajouter à ce SOS
				</Button>
			</div>
		</form>
	</Dialog.Content>
</Dialog.Root>
