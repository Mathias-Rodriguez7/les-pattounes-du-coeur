<script lang="ts">
	import * as Table from '#lib/components/ui/table/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { typesColors } from '#lib/constants/news.js';
	import { truncate } from '#lib/utils/string.ts';
	import { formatDateNum } from '#lib/utils/date.ts';
	import ShareNetworkIcon from './ShareNetworkIcon.svelte';
	import { SHARE_NETWORKS } from '#lib/news/shareTexts.ts';

	let { news, onclick, isSelected = false } = $props();
</script>

<Table.Row
	class="{isSelected
		? 'bg-accent hover:bg-accent'
		: 'hover:bg-muted/50'} h-14 cursor-pointer transition-colors"
	{onclick}
>
	<Table.Cell class="max-w-48 truncate font-medium">{truncate(news.title, 20)}</Table.Cell>
	<Table.Cell>
		<Badge class={typesColors[news.type]?.color}>{typesColors[news.type]?.label || news.type}</Badge
		>
	</Table.Cell>
	<Table.Cell class="whitespace-nowrap">{formatDateNum(news.createdAt)}</Table.Cell>
	<!-- Partagée sur les réseaux et les sites d'annonces : en couleur, sinon grisé -->
	<Table.Cell>
		<span class="flex items-center gap-1.5">
			{#each SHARE_NETWORKS as item, index (item.key)}
				<!-- Entre les réseaux sociaux et les sites d'annonces : un petit trait -->
				{#if item.group === 'listing' && SHARE_NETWORKS[index - 1]?.group === 'social'}
					<span class="h-3 w-px bg-border" aria-hidden="true"></span>
				{/if}
				<span
					title={news[item.field] ? `Partagée sur ${item.label}` : `Pas encore sur ${item.label}`}
				>
					<ShareNetworkIcon
						network={item.key}
						class="size-4 {news[item.field] ? item.activeClass : 'text-muted-foreground/40'}"
					/>
				</span>
			{/each}
			<span class="sr-only">
				{SHARE_NETWORKS.map((item) => `${news[item.field] ? 'Sur' : 'Pas sur'} ${item.label}`).join(
					', '
				)}
			</span>
		</span>
	</Table.Cell>
</Table.Row>
