<script lang="ts">
	import { SECTION_SCROLL_MARGIN } from '#lib/components/layout/SectionNav.svelte';
	import SectionCard from '#lib/components/cards/SectionCard.svelte';
	import PlacementCreateForm from '#lib/components/placements/PlacementCreateForm.svelte';
	import ContactTile from './ContactTile.svelte';
	import EntityLink from '#lib/components/links/EntityLink.svelte';
	import PlacementEditForm from '#lib/components/placements/PlacementEditForm.svelte';
	import PlacementSteps from '#lib/components/placements/PlacementSteps.svelte';
	import { formatDateNum } from '#lib/utils/date.ts';
	import { truncate } from '#lib/utils/string.ts';
	import { CAT_SECTION_CONFIG } from '#lib/constants/cat.ts';
	import {
		PLACEMENT_STATUS,
		PLACEMENT_TYPE_COLORS,
		PLACEMENT_TYPE_LABELS,
		isInHome,
		isOpenPlacement
	} from '#lib/constants/placement.ts';
	import type { CatFull, CatPlacement } from '#lib/types/cat.ts';
	import type { HostFull } from '#lib/types/host.ts';
	import { realEmail, realPhone } from '#lib/person/placeholderContact.ts';

	// Section « Familles d'accueil » de la fiche d'un chat : les placements pas encore finis.
	// Chaque carte : le type (classique / relais), l'étape, et les boutons pour la faire avancer
	interface Props {
		cat: CatFull;
		/** Toutes les FA : la liste du bouton « Placer » */
		hosts: HostFull[];
		/** Seule l'admin crée ou modifie un placement */
		isAdmin: boolean;
	}

	let { cat, hosts, isAdmin }: Props = $props();

	// Les placements pas encore finis : le chat est chez la FA (en place, en pause), puis les
	// transferts, puis les propositions
	const STEP_ORDER: Record<string, number> = { ACTIVE: 0, PAUSED: 0, TRANSFER: 1, PROPOSED: 2 };
	const shown = $derived<CatPlacement[]>(
		cat.placements
			.filter((p) => isOpenPlacement(p.status))
			.sort(
				(a, b) =>
					STEP_ORDER[a.status] - STEP_ORDER[b.status] ||
					// Le classique avant son relais
					(a.type === b.type ? 0 : a.type === 'LONG' ? -1 : 1)
			)
	);
	// Une place par FA sur la ligne (comme la section Bénévoles)
	const places = $derived(Math.max(1, shown.length));
	// À l'arrivée du chat, ses autres propositions et transferts sont clos
	const beforeArrival = $derived(
		shown.filter((p) => p.status === 'PROPOSED' || p.status === 'TRANSFER').length
	);
	const catLabel = $derived(cat.name ?? cat.catNumber ?? 'Ce chat');

	/** Le prénom de la FA d'un autre placement du chat (« Relais pendant la pause de Léa ») */
	function hostFirstName(placementId: string | null): string | null {
		return cat.placements.find((p) => p.id === placementId)?.host.profil.firstName ?? null;
	}

	/** Selon l'étape : « proposé le 02/11 », « depuis le 02/11/2026 », « du 01/12 au 15/12/2026 » */
	function datesOf(placement: CatPlacement): string | null {
		if (placement.status === 'PROPOSED' || placement.status === 'TRANSFER') {
			return `proposé le ${formatDateNum(placement.createdAt)}`;
		}
		if (!placement.startDate) return null;
		const start = new Date(placement.startDate);
		if (placement.endDate) {
			return `du ${formatDateNum(start)} au ${formatDateNum(placement.endDate)}`;
		}
		return start > new Date()
			? `à partir du ${formatDateNum(start)}`
			: `depuis le ${formatDateNum(start)}`;
	}

	/** « En pause depuis le 01/12 », « … retour prévu le 15/12/2026 » */
	function pauseOf(placement: CatPlacement): string | null {
		if (placement.status !== 'PAUSED' || !placement.pauseStart) return null;
		const since = `En pause depuis le ${formatDateNum(placement.pauseStart)}`;
		return placement.pauseEnd
			? `${since}, retour prévu le ${formatDateNum(placement.pauseEnd)}`
			: since;
	}
</script>

<!-- @container : le bouton « Ajouter » s'adapte à la largeur de la section, pas de l'écran -->
<!-- id : une tâche du dashboard ouvre la fiche ici (catTaskMode) -->
<div
	id="cat-placements"
	class="@container min-w-0 {SECTION_SCROLL_MARGIN}"
	style="flex: {places} 1 calc({places} * 15rem)"
>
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
						phone={realPhone(profil.phone)}
						email={realEmail(profil.email)}
					>
						{#snippet extraBadges()}
							<span
								class="rounded-md border border-black/10 px-2 py-0.5 text-xs font-semibold {PLACEMENT_STATUS[
									placement.status
								].badge}">{PLACEMENT_STATUS[placement.status].label}</span
							>
							<!-- Un chat FALD : sa FA classique le garde, sans fin prévue (signalement n°11) -->
							{#if cat.status === 'LONG_TERM' && placement.type === 'LONG' && isInHome(placement.status)}
								<span
									class="rounded-md border border-black/10 bg-violet-200 px-2 py-0.5 text-xs font-semibold text-violet-900"
									title="FA longue durée : le chat reste chez elle"
								>
									FALD
								</span>
							{/if}
						{/snippet}
						{#snippet name()}
							<EntityLink kind="host" id={placement.hostId}>
								{profil.firstName}
								{truncate(profil.lastName, 1)}.
							</EntityLink>
						{/snippet}
						{#snippet details()}
							{@const pause = pauseOf(placement)}
							{@const replaced = hostFirstName(placement.replacesId)}
							{#if pause}<span class="font-medium text-foreground">{pause}</span>{/if}
							{#if replaced}
								<span class="font-medium text-foreground"
									>Relais pendant la pause de {replaced}</span
								>
							{/if}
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
						{#snippet footer()}
							{#if isAdmin}
								<PlacementSteps
									{placement}
									{cat}
									hasOpenRelay={cat.placements.some(
										(p) => p.replacesId === placement.id && isOpenPlacement(p.status)
									)}
									{catLabel}
									{hosts}
									otherOpenCount={placement.status === 'TRANSFER' ? beforeArrival - 1 : 0}
								/>
							{/if}
						{/snippet}
					</ContactTile>
				{/each}
			</div>
		{:else}
			<p class="text-sm text-muted-foreground">Aucune famille d’accueil pour ce chat.</p>
			<!-- Une bénévole n'a pas le bouton « Ajouter » : on lui dit qui s'en charge (signalement n°28) -->
			{#if !isAdmin}
				<p class="mt-1 text-sm text-muted-foreground">
					Le placement est fait par une admin : prévenez-la si ce chat a besoin d’une famille.
				</p>
			{/if}
		{/if}
	</SectionCard>
</div>
