<script lang="ts">
	import SectionCard from '#lib/components/cards/SectionCard.svelte';
	import { HOST_SECTION_CONFIG } from '#lib/constants/host.ts';
	import {
		HOUSEHOLD_FIELDS,
		isHouseholdUnknown,
		type HouseholdData
	} from '#lib/hosts/household.ts';

	// La composition du foyer, en lecture : fiche d'une FA, demande FA, candidature
	let { data }: { data: HouseholdData } = $props();
</script>

<SectionCard
	icon={HOST_SECTION_CONFIG.household.icon}
	title={HOST_SECTION_CONFIG.household.label}
	color={HOST_SECTION_CONFIG.household.color}
>
	{#if isHouseholdUnknown(data)}
		<p class="text-xs text-muted-foreground italic">Non renseignée</p>
	{:else}
		<!-- Une ligne par info, la valeur à droite (comme les autres cartes de la fiche FA) -->
		<div>
			{#each HOUSEHOLD_FIELDS as field (field.key)}
				<div
					class="flex items-center justify-between gap-3 border-t border-black/5 py-2 text-sm"
					title={field.hint}
				>
					<span class="text-muted-foreground">{field.label}</span>
					<span class="font-semibold text-gray-900">{data[field.key] ?? 0}</span>
				</div>
			{/each}
		</div>
	{/if}
</SectionCard>
