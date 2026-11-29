<script lang="ts">
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Button, buttonVariants } from '#lib/components/ui/button/index.ts';
	import { LoaderCircle } from '@lucide/svelte';
	import SelectField from '#lib/components/fields/SelectField.svelte';
	import TextareaField from '#lib/components/fields/TextareaField.svelte';
	import { SOS_DISMISS_REASON_OPTIONS } from '#lib/constants/sos.ts';
	import { enhance, type SubmitFunction } from '$app/forms';
	import { toast } from 'svelte-sonner';

	// Classer un SOS sans suite : le motif (obligatoire) et une note.
	// `refuse` : à la validation (admin), le même choix s'appelle « Refuser ».
	// `current` : déjà sans suite, on modifie son motif et sa note
	let {
		sosId,
		refuse = false,
		current
	}: {
		sosId: string;
		refuse?: boolean;
		current?: { reason: string | null; note: string | null };
	} = $props();
	const editing = $derived(!!current);

	let open = $state(false);
	let reason = $state('');
	let note = $state('');
	let submitting = $state(false);

	// À l'ouverture : le motif et la note actuels (modification), sinon vides
	$effect(() => {
		if (open) {
			reason = current?.reason ?? '';
			note = current?.note ?? '';
		}
	});

	const handleEnhance: SubmitFunction = ({ cancel }) => {
		if (!reason) {
			toast.error('Choisissez un motif');
			cancel();
			return;
		}
		submitting = true;
		return async ({ result, update }) => {
			submitting = false;
			if (result.type === 'success') {
				toast.success(result.data?.message as string);
				open = false;
				await update();
			} else if (result.type === 'failure') {
				toast.error((result.data?.error as string) ?? 'Erreur');
			}
		};
	};
	import RequiredLegend from '#lib/components/fields/RequiredLegend.svelte';
</script>

<Dialog.Root bind:open>
	<Dialog.Trigger class={buttonVariants({ variant: 'outline', size: 'sm' })}>
		{editing ? 'Modifier le motif…' : refuse ? 'Refuser…' : 'Classer sans suite…'}
	</Dialog.Trigger>
	<Dialog.Content>
		<Dialog.Header>
			<Dialog.Title>
				{editing ? 'Modifier le motif' : refuse ? 'Refuser ce SOS' : 'Classer ce SOS sans suite'}
			</Dialog.Title>
			<Dialog.Description>
				{editing
					? 'Le SOS reste sans suite. Pour le reprendre, utilisez « Rouvrir le SOS ».'
					: refuse
						? 'Il ne sera pas proposé aux bénévoles et passe « sans suite ». Vous pourrez le rouvrir si besoin.'
						: 'Aucun chat ne sera créé. Vous pourrez le rouvrir si besoin.'}
			</Dialog.Description>
		</Dialog.Header>
		<RequiredLegend class="-mt-3" />
		<form method="POST" action="?/dismissSos" use:enhance={handleEnhance} class="grid gap-4">
			<input type="hidden" name="sosId" value={sosId} />
			<SelectField
				id="sos-dismiss-reason"
				name="dismissReason"
				label="Motif"
				options={SOS_DISMISS_REASON_OPTIONS}
				bind:value={reason}
				required
			/>
			<TextareaField
				id="sos-dismiss-note"
				name="dismissNote"
				label="Note (facultative)"
				placeholder="Ce qui s'est passé…"
				bind:value={note}
			/>
			<div class="flex justify-end gap-2">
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
					{editing ? 'Enregistrer' : refuse ? 'Refuser' : 'Classer sans suite'}
				</Button>
			</div>
		</form>
	</Dialog.Content>
</Dialog.Root>
