<script lang="ts">
	import { Badge } from '#lib/components/ui/badge/index.ts';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { ArrowLeft, CalendarDays, Heart } from '@lucide/svelte';
	import AssignVolunteerDialog from '#lib/components/forms/AssignVolunteerDialog.svelte';
	import FormFollowedBy from '#lib/components/forms/FormFollowedBy.svelte';
	import FormInProgressButton from '#lib/components/forms/FormInProgressButton.svelte';
	import PanelHeader from '#lib/components/panels/PanelHeader.svelte';
	import PanelMetaItem from '#lib/components/panels/PanelMetaItem.svelte';
	import { statusColors } from '#lib/constants/forms.ts';
	import { formatAge } from '#lib/utils/age.ts';
	import { formatDate } from '#lib/utils/date.ts';
	import type { AdoptionFormJson, FormWithRelations } from '#lib/types/form.ts';
	import type { VolunteerBasic } from '#lib/types/volunteer.ts';

	// En-tête d'une demande d'adoption (l'en-tête commun des fiches) : qui, statut, type,
	// date, qui la suit, « Je commence » / « Réassigner », crayon
	interface Props {
		form: FormWithRelations;
		/** À qui attribuer la demande (page Formulaires) */
		volunteers?: VolunteerBasic[];
		/** Admin, ou la bénévole qui a la demande libre : bouton « Réassigner » */
		canReassign?: boolean;
		/** Peut-elle traiter la demande ? Sinon, pas de crayon : elle doit d'abord se l'attribuer */
		canEdit?: boolean;
		/** Ouvert depuis la fiche du chat : bouton « Retour » */
		onClose?: () => void;
		onEdit: () => void;
	}

	let {
		form,
		volunteers = [],
		canReassign = false,
		canEdit = true,
		onClose,
		onEdit
	}: Props = $props();

	const data = $derived(form.data as AdoptionFormJson);
	const birthDate = $derived(data.birthDate ? new Date(data.birthDate) : null);
</script>

<PanelHeader
	title="{data.firstName} {data.lastName}"
	icon={Heart}
	iconClass="bg-pink-100 text-pink-700"
	onEdit={canEdit ? onEdit : undefined}
	editLabel="Modifier la demande"
	hasActions={(canEdit && form.status === 'PENDING') ||
		(form.type === 'ADOPTION_FLEXIBLE' && canReassign && volunteers.length > 0)}
>
	{#snippet before()}
		{#if onClose}
			<Button variant="ghost" size="sm" class="mb-3 w-fit" onclick={onClose}>
				<ArrowLeft class="size-4" />
				Retour à la fiche du chat
			</Button>
		{/if}
	{/snippet}
	{#snippet titleExtra()}
		{#if birthDate}
			<Badge class="bg-blue-100 text-blue-700">{formatAge(birthDate)}</Badge>
		{/if}
	{/snippet}
	{#snippet badges()}
		<Badge class={statusColors[form.status]?.color || 'bg-gray-100 text-gray-800'}>
			{statusColors[form.status]?.label}
		</Badge>
		<Badge class="bg-pink-100 text-pink-800">
			{form.type === 'ADOPTION_SPECIFIC'
				? `Chat spécifique${form.cat?.name ? ` · ${form.cat.name}` : ''}`
				: 'Demande libre'}
		</Badge>
	{/snippet}
	{#snippet meta()}
		<PanelMetaItem icon={CalendarDays}>Reçue le {formatDate(form.createdAt)}</PanelMetaItem>
		<!-- Retirer l'assignation : l'admin, ou celle qui a la demande libre (pour la libérer) -->
		<FormFollowedBy {form} canUnassign={canReassign} />
	{/snippet}
	{#snippet actions()}
		<!-- « Je commence » : la demande passe « en cours de traitement ».
		     (Les décisions, refuser ou adopter, restent en bas : on lit tout avant) -->
		{#if canEdit}
			<FormInProgressButton {form} canManage />
		{/if}
		{#if form.type === 'ADOPTION_FLEXIBLE' && canReassign && volunteers.length > 0}
			<AssignVolunteerDialog formId={form.id} currentVolunteerId={form.assignedToId} {volunteers} />
		{/if}
	{/snippet}
</PanelHeader>
