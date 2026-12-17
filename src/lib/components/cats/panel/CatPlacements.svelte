<script lang="ts">
	import SectionCard from '#lib/components/cards/SectionCard.svelte';
	import PlacementCreateForm from '#lib/components/placements/PlacementCreateForm.svelte';
	import ContactTile from './ContactTile.svelte';
	import EntityLink from '#lib/components/links/EntityLink.svelte';
	import PlacementEditForm from '#lib/components/placements/PlacementEditForm.svelte';
	import { Badge } from '#lib/components/ui/badge/index.ts';
	import { formatDateNum } from '#lib/utils/date.ts';
	import { truncate } from '#lib/utils/string.ts';
	import { CAT_SECTION_CONFIG } from '#lib/constants/cat.ts';
	import { PLACEMENT_TYPE_COLORS, PLACEMENT_TYPE_LABELS } from '#lib/constants/placement.ts';
	import type { CatFull, CatPlacement } from '#lib/types/cat.ts';
	import type { HostFull } from '#lib/types/host.ts';

	// Section « Familles d'accueil » de la fiche d'un chat : les placements EN COURS, par type
	interface Props {
		cat: CatFull;
		/** Toutes les FA : la liste du bouton « Placer » */
		hosts: HostFull[];
		/** Seule l'admin crée ou modifie un placement */
		isAdmin: boolean;
	}

	let { cat, hosts, isAdmin }: Props = $props();

	const activePlacements = $derived(
		cat.placements.filter(
			(p) =>
				(p.type === 'LONG' && (p.status === 'ACTIVE' || p.status === 'BREAK')) ||
				(p.type === 'SHORT' && p.status === 'ACTIVE') ||
				(p.type === 'PROPOSAL' && p.status === 'ACTIVE') ||
				(p.type === 'TRANSFER' && p.status === 'ACTIVE')
		)
	);

	const activeProposalPlacements = $derived(activePlacements.filter((p) => p.type === 'PROPOSAL'));
	const activeTransferPlacements = $derived(activePlacements.filter((p) => p.type === 'TRANSFER'));
	const activeLongPlacement = $derived(activePlacements.find((p) => p.type === 'LONG') ?? null);
	const activeShortPlacement = $derived(activePlacements.find((p) => p.type === 'SHORT') ?? null);

	// Dans l'ordre d'avant : propositions, transferts, classique, relais
	const shown = $derived<CatPlacement[]>([
		...activeProposalPlacements,
		...activeTransferPlacements,
		...(activeLongPlacement ? [activeLongPlacement] : []),
		...(activeShortPlacement ? [activeShortPlacement] : [])
	]);
	// Une place par FA sur la ligne (comme la section Bénévoles)
	const places = $derived(Math.max(1, shown.length));

	/** « depuis le 02/11/2026 », « à partir du 05/01/2027 », « du 01/12 au 15/12/2026 » */
	function datesOf(placement: CatPlacement): string | null {
		if (!placement.startDate) return null;
		const start = new Date(placement.startDate);
		if (placement.endDate) {
			return `du ${formatDateNum(start)} au ${formatDateNum(placement.endDate)}`;
		}
		return start > new Date()
			? `à partir du ${formatDateNum(start)}`
			: `depuis le ${formatDateNum(start)}`;
	}
</script>

<!-- @container : le bouton « Ajouter » s'adapte à la largeur de la section, pas de l'écran -->
<div class="@container min-w-0" style="flex: {places} 1 calc({places} * 15rem)">
	<SectionCard
		icon={CAT_SECTION_CONFIG.host.icon}
		title={shown.length > 1 ? `Familles d’accueil (${shown.length})` : 'Famille d’accueil'}
		color={CAT_SECTION_CONFIG.host.color}
		class="h-full"
	>
		{#snippet action()}
			{#if isAdmin}
				<PlacementCreateForm catId={cat.id} {cat} {hosts} />
			{/if}
		{/snippet}

		{#if shown.length > 0}
			<div class="grid grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] gap-2.5">
				{#each shown as placement (placement.id)}
					{@const profil = placement.host.profil}
					<ContactTile
						badge={PLACEMENT_TYPE_LABELS[placement.type]}
						badgeClass={PLACEMENT_TYPE_COLORS[placement.type].badge}
						tileClass="border-violet-500 bg-violet-100"
						firstName={profil.firstName}
						date={datesOf(placement)}
						phone={profil.phone}
						email={profil.email}
					>
						{#snippet extraBadges()}
							{#if placement.status === 'BREAK'}
								<Badge variant="outline" class="text-xs">En pause</Badge>
							{/if}
						{/snippet}
						{#snippet name()}
							<EntityLink kind="host" id={placement.hostId}>
								{profil.firstName}
								{truncate(profil.lastName, 1)}.
							</EntityLink>
						{/snippet}
						{#snippet details()}
							{#if profil.address || profil.city}
								<span class="truncate">
									{[profil.address, profil.city].filter(Boolean).join(', ')}
								</span>
							{/if}
						{/snippet}
						{#snippet actions()}
							{#if isAdmin}
								<PlacementEditForm {cat} {placement} />
							{/if}
						{/snippet}
					</ContactTile>
				{/each}
			</div>
		{:else}
			<p class="text-sm text-muted-foreground">Aucune famille d’accueil pour ce chat.</p>
		{/if}
	</SectionCard>
</div>
