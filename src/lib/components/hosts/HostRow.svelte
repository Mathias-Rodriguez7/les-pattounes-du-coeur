<script lang="ts">
	import * as Table from '#lib/components/ui/table/index.js';
	import { Badge } from '#lib/components/ui/badge/index.ts';
	import BooleanIcon from '../icons/BooleanIcon.svelte';
	import { HOST_TYPES, healColors, outdoorColors, socializeColors } from '#lib/constants/host.ts';
	import type { HostType } from '@prisma/client';
	import { ChevronRight } from '@lucide/svelte';
	import { missingContact } from '#lib/person/placeholderContact.ts';

	const { host, isSelected = false, onclick } = $props();

	const fullName = $derived(`${host.profil.firstName} ${host.profil.lastName}`);
	const placementsCount = $derived(host.placements?.length || 0);
	// Reprise des Sheets sans téléphone ou sans email
	const toComplete = $derived(missingContact(host.profil).length > 0);
</script>

<Table.Row
	class="{isSelected
		? 'bg-accent hover:bg-accent'
		: 'hover:bg-muted/50'} h-14 cursor-pointer transition-colors"
	{onclick}
	data-row-id={host.id}
>
	<!-- Le nom, et dessous son type en entier (plus de colonne « Type » aux mots coupés) -->
	<Table.Cell class="max-w-44 py-2" title={fullName}>
		<p class="truncate font-semibold text-gray-900">{fullName}</p>
		<!-- Le type en couleur (la même que sur la fiche) -->
		<Badge
			class="mt-0.5 px-1.5 py-0 text-[11px] {HOST_TYPES[host.type as HostType]?.color ??
				'bg-gray-100 text-gray-800'}"
		>
			{HOST_TYPES[host.type as HostType]?.label ?? host.type}
		</Badge>
		{#if toComplete}
			<Badge class="mt-0.5 bg-amber-100 px-1.5 py-0 text-[11px] text-amber-800">
				Coordonnées à compléter
			</Badge>
		{/if}
	</Table.Cell>

	<Table.Cell class="hidden text-center sm:table-cell">
		<BooleanIcon value={host.hasAnimalsAtHome} />
	</Table.Cell>

	<Table.Cell class="hidden text-sm sm:table-cell">
		<Badge class={socializeColors[host.socialize]?.color || 'bg-gray-100 text-gray-800'}>
			{socializeColors[host.socialize]?.label || host.socialize}
		</Badge>
	</Table.Cell>

	<Table.Cell class="hidden text-center text-sm sm:table-cell">
		<Badge class={healColors[host.heal]?.color || 'bg-gray-100 text-gray-800'}>
			{healColors[host.heal]?.label || host.heal}
		</Badge>
	</Table.Cell>

	<Table.Cell class="hidden text-center text-sm font-medium sm:table-cell">
		{placementsCount}
	</Table.Cell>

	<Table.Cell class="hidden text-center sm:table-cell">
		<Badge class={outdoorColors[host.outdoor]?.color}>{outdoorColors[host.outdoor]?.label}</Badge>
	</Table.Cell>

	<Table.Cell class="w-8 text-muted-foreground sm:hidden">
		<ChevronRight class="size-4" />
	</Table.Cell>
</Table.Row>
