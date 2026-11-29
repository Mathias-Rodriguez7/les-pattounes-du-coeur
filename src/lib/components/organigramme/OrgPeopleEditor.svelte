<script lang="ts">
	import { Plus, X } from '@lucide/svelte';
	import { Button } from '#lib/components/ui/button/index.ts';
	import VolunteerCombobox from '#lib/components/volunteers/VolunteerCombobox.svelte';

	// Les personnes d'une carte : des pastilles (✕ pour retirer) et « Ajouter ».
	// Envoie `name` = la liste des id, en JSON.
	interface Props {
		value: string[];
		choices: { id: string; name: string }[];
		name?: string;
		label?: string;
	}

	let { value = $bindable(), choices, name = 'people', label = 'Personnes' }: Props = $props();

	let chosen = $state('');
	const nameOf = (id: string) => choices.find((c) => c.id === id)?.name ?? 'Bénévole partie';
	const available = $derived(choices.filter((c) => !value.includes(c.id)));

	function add() {
		if (!chosen || value.includes(chosen)) return;
		value = [...value, chosen];
		chosen = '';
	}
</script>

<div class="grid gap-2">
	<p class="text-sm font-medium">{label}</p>
	{#if value.length}
		<ul class="flex flex-wrap gap-1.5">
			{#each value as id (id)}
				<li class="flex items-center gap-1 rounded-full bg-muted py-1 pr-1 pl-3 text-sm">
					{nameOf(id)}
					<button
						type="button"
						aria-label="Retirer {nameOf(id)}"
						onclick={() => (value = value.filter((v) => v !== id))}
						class="inline-flex size-6 items-center justify-center rounded-full hover:bg-background"
					>
						<X class="size-3.5" />
					</button>
				</li>
			{/each}
		</ul>
	{:else}
		<p class="text-sm text-muted-foreground">Personne pour l'instant.</p>
	{/if}
	<div class="flex gap-2">
		<div class="min-w-0 flex-1">
			<VolunteerCombobox volunteers={available} bind:value={chosen} name="" />
		</div>
		<Button type="button" variant="outline" onclick={add} disabled={!chosen}>
			<Plus class="size-4" /> Ajouter
		</Button>
	</div>
	<input type="hidden" {name} value={JSON.stringify(value)} />
</div>
