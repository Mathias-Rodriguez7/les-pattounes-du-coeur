<script lang="ts">
	import SectionCard from '#lib/components/cards/SectionCard.svelte';
	import ContactTile from './ContactTile.svelte';
	import { Badge } from '#lib/components/ui/badge/index.ts';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { CAT_SECTION_CONFIG } from '#lib/constants/cat.ts';
	import { formatDateNum } from '#lib/utils/date.ts';
	import { truncate } from '#lib/utils/string.ts';
	import type { AdoptionFormJson, FormWithBlacklist } from '#lib/types/form.ts';

	// Section « Demandes d'adoption » de la fiche d'un chat : une carte par demande en attente,
	// comme les cartes Bénévoles et FA (nom, date, Appeler / Écrire). Le détail s'ouvre avec « Traiter ».
	interface Props {
		/** Les demandes précises en attente pour ce chat (avec leur éventuelle blacklist) */
		requests: FormWithBlacklist[];
		/**
		 * « Traiter » : le composant ne décide pas quoi afficher, il PRÉVIENT son parent.
		 * C'est CatPanel qui remplace alors la fiche par le panneau de la demande.
		 */
		onOpen: (formId: string) => void;
	}

	let { requests, onOpen }: Props = $props();

	// Repliable comme Maladies, Documents, Soins, mais OUVERTE au départ : une demande en attente
	// est une chose à faire, elle doit se voir
	let open = $state(true);
</script>

<!-- Aucune demande : la section n'apparaît pas -->
{#if requests.length > 0}
	<SectionCard
		icon={CAT_SECTION_CONFIG.adoptions.icon}
		title="Demandes d’adoption ({requests.length})"
		color="amber"
		collapsible
		bind:open
	>
		<div class="grid grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] gap-2.5">
			{#each requests as request (request.id)}
				{@const answers = request.data as AdoptionFormJson}
				{@const firstName = answers.firstName ?? ''}
				<ContactTile
					badge="Demande"
					badgeClass="bg-amber-200 text-amber-900"
					tileClass="border-amber-500 bg-amber-100"
					{firstName}
					phone={answers.phone}
					email={request.email}
					date="reçue le {formatDateNum(request.createdAt)}"
					actionsSpace="pr-20"
				>
					{#snippet extraBadges()}
						{#if request.blacklist}
							<Badge class="bg-red-100 text-xs text-red-700" title={request.blacklist.reason}>
								Blacklisté
							</Badge>
						{/if}
					{/snippet}
					{#snippet name()}
						{firstName}
						{answers.lastName ? `${truncate(answers.lastName, 1)}.` : ''}
					{/snippet}
					{#snippet actions()}
						<!-- L'action principale d'une demande : ouvrir son détail pour la traiter -->
						<Button size="sm" class="rounded-2xl" onclick={() => onOpen(request.id)}>
							Traiter
						</Button>
					{/snippet}
				</ContactTile>
			{/each}
		</div>
	</SectionCard>
{/if}
