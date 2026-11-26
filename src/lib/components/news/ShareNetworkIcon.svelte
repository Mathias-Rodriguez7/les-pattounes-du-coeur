<script lang="ts">
	import SocialIcon, { SOCIAL_NETWORKS } from '#lib/components/icons/SocialIcon.svelte';
	import { Megaphone } from '@lucide/svelte';
	import type { SocialNetwork } from '#lib/news/shareTexts.ts';

	// Le logo d'un réseau de partage : la marque pour Facebook / Instagram / TikTok, une icône
	// neutre (porte-voix) pour les sites d'annonces, qui n'ont pas de logo intégré.
	let { network, class: className = 'size-4' }: { network: SocialNetwork; class?: string } =
		$props();

	const brand = $derived(
		network in SOCIAL_NETWORKS ? (network as keyof typeof SOCIAL_NETWORKS) : null
	);
</script>

{#if brand}
	<SocialIcon network={brand} class={className} />
{:else}
	<Megaphone class={className} aria-hidden="true" />
{/if}
