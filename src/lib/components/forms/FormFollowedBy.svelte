<script lang="ts">
	import { UserRound, UserRoundX } from '@lucide/svelte';
	import EntityLink from '#lib/components/links/EntityLink.svelte';
	import PanelMetaItem from '#lib/components/panels/PanelMetaItem.svelte';
	import UnassignFormButton from './UnassignFormButton.svelte';

	// Dans la ligne d'infos d'une demande : qui la suit (avec la croix pour retirer
	// l'assignation), ou « Personne ne la suit » en rouge
	interface Props {
		form: {
			id: string;
			assignedToId: string | null;
			assignedTo?: { profil: { firstName: string; lastName: string } } | null;
		};
		canUnassign?: boolean;
	}

	let { form, canUnassign = false }: Props = $props();

	const name = $derived(
		form.assignedTo ? `${form.assignedTo.profil.firstName} ${form.assignedTo.profil.lastName}` : ''
	);
</script>

{#if name}
	<PanelMetaItem icon={UserRound}>
		Suivie par
		<EntityLink kind="volunteer" id={form.assignedToId} class="font-medium text-foreground">
			{name}
		</EntityLink>
		{#if canUnassign}<UnassignFormButton formId={form.id} {name} />{/if}
	</PanelMetaItem>
{:else}
	<PanelMetaItem icon={UserRoundX} alert>Personne ne la suit</PanelMetaItem>
{/if}
