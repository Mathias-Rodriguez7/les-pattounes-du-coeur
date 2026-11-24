<script lang="ts">
	import * as Table from '#lib/components/ui/table/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { typesColors } from '#lib/constants/news.js';
	import { truncate } from '#lib/utils/string.ts';
	import { formatDateNum } from '#lib/utils/date.ts';
	import SocialIcon from '#lib/components/icons/SocialIcon.svelte';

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
	<!-- Partagée sur les réseaux : en couleur, sinon grisé -->
	<Table.Cell>
		<span class="flex items-center gap-1.5">
			<span title={news.facebookSharedAt ? 'Partagée sur Facebook' : 'Pas encore sur Facebook'}>
				<SocialIcon
					network="facebook"
					class="size-4 {news.facebookSharedAt ? 'text-[#0866FF]' : 'text-muted-foreground/40'}"
				/>
			</span>
			<span title={news.instagramSharedAt ? 'Partagée sur Instagram' : 'Pas encore sur Instagram'}>
				<SocialIcon
					network="instagram"
					class="size-4 {news.instagramSharedAt ? 'text-[#FF0069]' : 'text-muted-foreground/40'}"
				/>
			</span>
			<span class="sr-only">
				{news.facebookSharedAt ? 'Sur Facebook' : 'Pas sur Facebook'},
				{news.instagramSharedAt ? 'sur Instagram' : 'pas sur Instagram'}
			</span>
		</span>
	</Table.Cell>
</Table.Row>
