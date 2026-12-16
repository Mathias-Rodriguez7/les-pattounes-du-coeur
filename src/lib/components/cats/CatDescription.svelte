<script lang="ts">
	import SectionCard from '#lib/components/cards/SectionCard.svelte';
	import { CAT_SECTION_CONFIG } from '#lib/constants/cat.ts';

	// La carte « Description » d'un chat (fenêtre de la liste et page du chat)
	let { description }: { description: string | null } = $props();
</script>

{#if description}
	<SectionCard
		icon={CAT_SECTION_CONFIG.description.icon}
		title={CAT_SECTION_CONFIG.description.label}
		color={CAT_SECTION_CONFIG.description.color}
	>
		<p class="ml-6 text-sm leading-relaxed text-muted-foreground">
			{description}
		</p>
	</SectionCard>
{/if}
