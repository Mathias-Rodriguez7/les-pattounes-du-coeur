<script lang="ts">
	import * as Table from '#lib/components/ui/table/index.js';
	import { Badge } from '#lib/components/ui/badge/index.ts';
	import { statusColors, typesLabels } from '#lib/constants/forms.ts';
	import { formatDateNum } from '#lib/utils/date.ts';

	let { form, isSelected = false, onclick } = $props();

	// Qui la suit : la personne en charge, ou (candidatures bénévole / colab) les admins
	type Person = { profil: { firstName: string; lastName: string } };
	const assignedName = $derived(
		form.assignedTo
			? `${form.assignedTo.profil.firstName} ${form.assignedTo.profil.lastName}`
			: form.assignees?.length
				? form.assignees
						.map((a: { volunteer: Person }) => `${a.volunteer.profil.firstName}`)
						.join(', ')
				: 'Non assigné'
	);

	// La personne, et (demande précise) le chat : lisible d'un coup d'œil, même sur téléphone
	const data = $derived(
		(form.data ?? {}) as { firstName?: string; lastName?: string; companyName?: string }
	);
	const personName = $derived(
		[data.firstName, data.lastName].filter(Boolean).join(' ') || data.companyName || form.email
	);
	const typeLabel = $derived(
		form.type === 'ADOPTION_SPECIFIC' && form.cat?.name
			? `Pour ${form.cat.name}`
			: form.type === 'COLAB' && data.companyName
				? `Partenariat · ${data.companyName}`
				: (typesLabels[form.type]?.label ?? form.type)
	);
</script>

<Table.Row
	class="{isSelected
		? 'bg-accent hover:bg-accent'
		: 'hover:bg-muted/50'} h-14 cursor-pointer transition-colors"
	{onclick}
	data-row-id={form.id}
>
	<!-- La demande prend la place libre ; les autres colonnes, juste ce qu'il leur faut -->
	<Table.Cell class="w-full py-2">
		<p class="line-clamp-2 font-semibold">{personName}</p>
		<Badge class="mt-0.5 {typesLabels[form.type]?.color || 'bg-gray-100 text-gray-800'}">
			{typeLabel}
		</Badge>
	</Table.Cell>
	<!-- Le statut, et dessous la blacklist : une seule colonne, même sur téléphone -->
	<Table.Cell class="w-px">
		<div class="flex flex-col items-start gap-1">
			<Badge class={statusColors[form.status]?.color || 'bg-gray-100 text-gray-800'}>
				{statusColors[form.status]?.label || form.status}
			</Badge>
			{#if form.blacklist}
				<Badge class="bg-red-100 text-red-700" title={form.blacklist.reason}>Blacklisté</Badge>
			{/if}
			<!-- Liste très étroite (une fiche ouverte à côté) : la date passe ici -->
			<span class="text-xs whitespace-nowrap text-muted-foreground @md:hidden">
				{formatDateNum(form.createdAt)}
			</span>
		</div>
	</Table.Cell>
	<!-- Liste étroite (téléphone, ou une fiche ouverte à côté) : colonne masquée -->
	<Table.Cell class="hidden @lg:table-cell">
		<span class="block max-w-28 truncate text-sm text-muted-foreground" title={assignedName}>
			{assignedName}
		</span>
	</Table.Cell>
	<Table.Cell class="hidden w-px pr-3 whitespace-nowrap @md:table-cell">
		<span class="text-sm text-muted-foreground">{formatDateNum(form.createdAt)}</span>
	</Table.Cell>
</Table.Row>
