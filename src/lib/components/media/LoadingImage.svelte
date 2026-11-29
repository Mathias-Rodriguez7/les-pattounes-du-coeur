<script lang="ts">
	import type { HTMLImgAttributes } from 'svelte/elements';
	import Skeleton from '#lib/components/ui/skeleton/skeleton.svelte';

	// Une image avec un squelette gris qui « respire » tant qu'elle charge,
	// puis qui apparaît en fondu : plus de bloc vide qui saute d'un coup.

	type Props = HTMLImgAttributes & {
		/** La boîte qui garde la place de l'image (taille, position). « relative » est ajouté tout
		 *  seul, sauf si la boîte est déjà positionnée (« absolute inset-0 » pour remplir un cadre,
		 *  comme la photo de l'en-tête d'un chat) */
		wrapperClass?: string;
	};
	let { wrapperClass = '', class: className = '', ...rest }: Props = $props();

	// Le squelette est en « absolute inset-0 » : sans boîte positionnée autour, il recouvrirait
	// toute la page. Mais « relative » à côté d'« absolute » l'emporterait (ordre du CSS de Tailwind)
	const positioned = $derived(/(^|\s)(absolute|fixed|sticky)(\s|$)/.test(wrapperClass));

	let img = $state<HTMLImageElement | null>(null);
	let loaded = $state(false);

	// Image déjà en cache (ou chargée avant que la page soit active) : pas de squelette
	$effect(() => {
		if (img?.complete && img.naturalWidth > 0) loaded = true;
	});
</script>

<span class="block overflow-hidden {positioned ? '' : 'relative'} {wrapperClass}">
	{#if !loaded}
		<Skeleton class="absolute inset-0 rounded-none" aria-hidden="true" />
	{/if}
	<img
		bind:this={img}
		{...rest}
		onload={() => (loaded = true)}
		onerror={() => (loaded = true)}
		class="transition-opacity duration-300 {loaded ? 'opacity-100' : 'opacity-0'} {className}"
	/>
</span>
