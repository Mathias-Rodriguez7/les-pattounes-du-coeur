<script lang="ts">
	import { Trash2 } from '@lucide/svelte';
	import { enhance } from '$app/forms';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { orgSubmit } from './submit.ts';

	// Supprimer en deux temps : un 1er clic demande confirmation, le 2e supprime
	interface Props {
		action: string;
		id: string;
		label: string;
		/** Ce qui se passe, dit au moment de confirmer */
		warning: string;
		onDone: () => void;
	}

	let { action, id, label, warning, onDone }: Props = $props();

	let confirming = $state(false);
	let busy = $state(false);
</script>

<form method="POST" {action} use:enhance={orgSubmit((v) => (busy = v), onDone)} class="contents">
	<input type="hidden" name="id" value={id} />
	{#if confirming}
		<div class="flex flex-wrap items-center gap-2 rounded-lg bg-destructive/10 p-2 text-sm">
			<span class="text-destructive">{warning}</span>
			<Button type="submit" variant="destructive" size="sm" disabled={busy}>Confirmer</Button>
			<Button type="button" variant="ghost" size="sm" onclick={() => (confirming = false)}>
				Annuler
			</Button>
		</div>
	{:else}
		<Button
			type="button"
			variant="ghost"
			size="sm"
			class="text-destructive hover:text-destructive"
			onclick={() => (confirming = true)}
		>
			<Trash2 class="size-4" />
			{label}
		</Button>
	{/if}
</form>
