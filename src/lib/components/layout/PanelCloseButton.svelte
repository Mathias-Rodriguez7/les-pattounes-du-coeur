<script lang="ts">
	import { X } from '@lucide/svelte';

	// La croix d'un panneau de détail (ordinateur) : posée sur son coin en haut à droite,
	// elle ferme la fiche et ramène à la vue d'ensemble « À faire ».
	// Le parent doit être en `relative`. Sur téléphone, la fenêtre plein écran a déjà sa croix.
	let { onclick, label = 'Fermer la fiche' }: { onclick: () => void; label?: string } = $props();
</script>

<button
	type="button"
	{onclick}
	aria-label={label}
	title={label}
	class="absolute -top-2.5 -right-2.5 z-20 hidden size-8 items-center justify-center rounded-full bg-card text-muted-foreground shadow-md ring-1 ring-border transition-colors hover:text-foreground lg:flex"
>
	<X class="size-4" />
</button>
