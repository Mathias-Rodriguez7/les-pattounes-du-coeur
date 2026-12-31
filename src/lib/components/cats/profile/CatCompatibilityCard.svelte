<script lang="ts">
	import type { Cat } from '@prisma/client';
	import SectionCard from '#lib/components/cards/SectionCard.svelte';
	import BooleanIcon from '#lib/components/icons/BooleanIcon.svelte';
	import { CAT_OUTDOOR_NEED, CAT_SECTION_CONFIG } from '#lib/constants/cat.ts';

	interface Props {
		cat: Pick<Cat, 'isOkDog' | 'isOkCat' | 'isOkChild' | 'outdoorNeed'>;
		class?: string;
	}

	let { cat, class: className = '' }: Props = $props();

	const rows = $derived([
		{ label: 'Chien', value: cat.isOkDog },
		{ label: 'Chat', value: cat.isOkCat },
		{ label: 'Enfant', value: cat.isOkChild }
	]);
</script>

<SectionCard
	icon={CAT_SECTION_CONFIG.compatibility.icon}
	title={CAT_SECTION_CONFIG.compatibility.label}
	color={CAT_SECTION_CONFIG.compatibility.color}
	class={className}
>
	<div class="space-y-1">
		{#each rows as row (row.label)}
			<div class="flex items-center justify-between">
				<span class="text-muted-foreground">{row.label}</span>
				<!-- null = « Non renseigné » (un chaton d'un mois n'est pas « incompatible » avec tout) -->
				<BooleanIcon value={row.value} />
			</div>
		{/each}
		<!-- Ce dont il a besoin dehors -->
		<div class="flex items-center justify-between gap-3">
			<span class="text-muted-foreground">Extérieur</span>
			{#if cat.outdoorNeed}
				<span class="text-right text-sm">{CAT_OUTDOOR_NEED[cat.outdoorNeed].label}</span>
			{:else}
				<BooleanIcon value={null} />
			{/if}
		</div>
	</div>
</SectionCard>
