<script lang="ts">
	import { onMount } from 'svelte';

	// L'anti-spam d'un formulaire public : à placer une fois dans le <form>.
	// 1. Le « pot de miel » : un champ invisible et hors du parcours clavier ; les robots le remplissent.
	// 2. Le délai : le temps passé sur le formulaire part avec les réponses (fillMs), mesuré
	//    par le navigateur lui-même (pas d'écart d'horloge avec le serveur). Le serveur décide.
	let { idPrefix }: { idPrefix: string } = $props();

	let trap: HTMLInputElement;

	onMount(() => {
		const form = trap.form;
		if (!form) return;
		const shownAt = Date.now();
		// formdata : déclenché à chaque envoi, y compris par use:enhance (new FormData(form))
		const addFillTime = (event: FormDataEvent) =>
			event.formData.set('fillMs', String(Date.now() - shownAt));
		form.addEventListener('formdata', addFillTime);
		return () => form.removeEventListener('formdata', addFillTime);
	});
</script>

<!-- style (et non une classe) : ce champ ne doit JAMAIS redevenir visible -->
<div
	style="position: absolute; left: -9999px; width: 1px; height: 1px; overflow: hidden;"
	aria-hidden="true"
>
	<label for="{idPrefix}-website">Site web</label>
	<input
		bind:this={trap}
		id="{idPrefix}-website"
		name="website"
		type="text"
		tabindex="-1"
		autocomplete="off"
	/>
</div>
