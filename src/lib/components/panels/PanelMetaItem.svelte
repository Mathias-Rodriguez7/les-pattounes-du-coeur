<script lang="ts">
	import type { Component, Snippet } from 'svelte';

	// Une info de la ligne d'infos d'un en-tête de fiche : une petite icône et un texte.
	// alert : en rouge (ex : « Personne ne la suit »)
	interface Props {
		icon: Component<{ class?: string }>;
		alert?: boolean;
		children: Snippet;
	}

	let { icon: Icon, alert = false, children }: Props = $props();
</script>

<span class="inline-flex items-center gap-1.5 {alert ? 'font-medium text-red-700' : ''}">
	<Icon class="size-4 shrink-0" />
	{@render children()}
</span>
