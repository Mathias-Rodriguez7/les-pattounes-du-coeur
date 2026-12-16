<script lang="ts">
	import { page } from '$app/state';
	import ErrorView from '#lib/components/feedback/ErrorView.svelte';
	import CatGoneView from '#lib/components/cats/CatGoneView.svelte';
</script>

<!-- Erreur dans une page du site (404 d'un chat, accès refusé, panne…) : menu ou sidebar restent là.
     La page d'un chat qui n'est plus à l'adoption (410) a la sienne -->
{#if page.error?.goneCat}
	<CatGoneView cat={page.error.goneCat} />
{:else}
	<ErrorView />
{/if}
