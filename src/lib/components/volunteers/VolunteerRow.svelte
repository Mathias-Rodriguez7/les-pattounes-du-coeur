<script lang="ts">
	import * as Table from '#lib/components/ui/table/index.js';
	import { Badge } from '#lib/components/ui/badge/index.ts';
	import { districtLabel } from '#lib/utils/districts.ts';
	import { VOLUNTEER_ROLE_OPTIONS, roleColors } from '#lib/constants/volunteer.ts';
	import { ChevronRight } from '@lucide/svelte';
	import { TASK_URGENCY } from '#lib/constants/tasks.ts';
	import { countByUrgency } from '#lib/tasks/board.ts';
	import type { Task } from '#lib/tasks/tasks.ts';
	import type { VolunteerWithRelations } from '#lib/types/volunteer.ts';

	const {
		volunteer,
		isSelected = false,
		onclick,
		tasks = []
	}: {
		volunteer: VolunteerWithRelations;
		isSelected?: boolean;
		onclick: () => void;
		/** Ce qu'elle a à faire (colonne « À faire ») */
		tasks?: Task[];
	} = $props();

	const taskCounts = $derived(countByUrgency(tasks));
	const roleLabel = $derived(
		VOLUNTEER_ROLE_OPTIONS.find((option) => option.value === volunteer.role)?.label ??
			volunteer.role
	);

	const fullName = $derived(`${volunteer.profil.firstName} ${volunteer.profil.lastName}`);
	const catsCount = $derived(volunteer.cats.length);
	const formsCount = $derived(volunteer.assignedForms.length);
	const isDistrict = $derived(volunteer.profil.city === 'Montpellier' && volunteer.profil.district);
	const location = $derived(
		volunteer.profil.city === 'Montpellier' && volunteer.profil.district
			? districtLabel(volunteer.profil.district)
			: volunteer.profil.city !== 'Montpellier'
				? volunteer.profil.city
				: '—'
	);

	const locationBadgeClass = $derived(
		isDistrict ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
	);
	const locationLabel = $derived(isDistrict ? '📍 Quartier' : '🌍 Ville');
</script>

<Table.Row
	class="{isSelected
		? 'bg-accent hover:bg-accent'
		: 'hover:bg-muted/50'} h-14 cursor-pointer transition-colors"
	{onclick}
	data-row-id={volunteer.id}
>
	<!-- Le nom, et dessous son rôle en entier (plus de colonne « Rôle » aux mots coupés) -->
	<Table.Cell class="max-w-44 py-2" title={fullName}>
		<p class="truncate font-semibold text-gray-900">{fullName}</p>
		<!-- Le rôle en couleur (la même que sur la fiche) -->
		<Badge
			class="mt-0.5 px-1.5 py-0 text-[11px] {roleColors[volunteer.role] ||
				'bg-gray-100 text-gray-800'}"
		>
			{roleLabel}
		</Badge>
	</Table.Cell>

	<!-- Le quartier ou la ville : en entier tant qu'il y a la place, coupé par le CSS sinon -->
	<Table.Cell class="hidden max-w-36 text-sm text-gray-600 sm:table-cell" title={location}>
		<!-- La ville en italique (en plus de sa couleur), le quartier en droit -->
		<Badge
			class="max-w-full {locationBadgeClass} {isDistrict ? '' : 'italic'}"
			title={locationLabel}
		>
			<span class="truncate">{location}</span>
		</Badge>
	</Table.Cell>

	<Table.Cell class="hidden text-center sm:table-cell">{catsCount}</Table.Cell>
	<Table.Cell class="hidden text-center sm:table-cell">{formsCount}</Table.Cell>

	<!-- À faire : ses tâches urgentes (rouge) et de la semaine (orange) -->
	<Table.Cell class="text-center">
		<div
			class="flex justify-center gap-1"
			title="{tasks.length} tâche{tasks.length > 1 ? 's' : ''}"
		>
			{#if taskCounts.URGENT > 0}
				<span class="rounded-md px-1.5 text-xs font-semibold {TASK_URGENCY.URGENT.color}">
					{taskCounts.URGENT}
				</span>
			{/if}
			{#if taskCounts.WEEK + taskCounts.WATCH > 0}
				<span class="rounded-md px-1.5 text-xs font-semibold {TASK_URGENCY.WEEK.color}">
					{taskCounts.WEEK + taskCounts.WATCH}
				</span>
			{/if}
			{#if tasks.length === 0}
				<span class="text-xs text-muted-foreground">—</span>
			{/if}
		</div>
	</Table.Cell>

	<!-- Flèche : indique sur mobile qu'on peut toucher la ligne -->
	<Table.Cell class="w-8 text-muted-foreground sm:hidden">
		<ChevronRight class="size-4" />
	</Table.Cell>
</Table.Row>
