<script lang="ts">
	// Une information des pages légales : sa valeur, ou un repère bien visible tant qu'elle
	// n'est pas fournie par l'association (lib/constants/legal.ts)
	let { value, label }: { value: string | null; label: string } = $props();
</script>

{#if value}{value}{:else}<mark class="rounded bg-amber-100 px-1 text-amber-900"
		>[À compléter : {label}]</mark
	>{/if}
