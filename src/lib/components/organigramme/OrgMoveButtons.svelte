<script lang="ts">
	import { ChevronLeft, ChevronRight, ChevronUp, ChevronDown } from '@lucide/svelte';
	import { enhance } from '$app/forms';
	import { orgSubmit } from './submit.ts';

	// Déplacer un élément d'un cran (pôle, carte) : deux petites flèches
	interface Props {
		action: string;
		id: string;
		label: string;
		first: boolean;
		last: boolean;
		/** Flèches gauche / droite (colonnes, étapes) ou haut / bas */
		horizontal?: boolean;
	}

	let { action, id, label, first, last, horizontal = true }: Props = $props();

	let busy = $state(false);
	const Before = $derived(horizontal ? ChevronLeft : ChevronUp);
	const After = $derived(horizontal ? ChevronRight : ChevronDown);
</script>

<form method="POST" {action} use:enhance={orgSubmit((v) => (busy = v))} class="flex gap-0.5">
	<input type="hidden" name="id" value={id} />
	<button
		type="submit"
		name="direction"
		value="up"
		disabled={first || busy}
		aria-label="Avancer {label}"
		class="inline-flex size-7 items-center justify-center rounded-md hover:bg-black/5 disabled:opacity-30"
	>
		<Before class="size-4" />
	</button>
	<button
		type="submit"
		name="direction"
		value="down"
		disabled={last || busy}
		aria-label="Reculer {label}"
		class="inline-flex size-7 items-center justify-center rounded-md hover:bg-black/5 disabled:opacity-30"
	>
		<After class="size-4" />
	</button>
</form>
