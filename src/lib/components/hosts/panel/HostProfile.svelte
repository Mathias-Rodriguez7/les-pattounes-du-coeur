<script lang="ts">
	import HostHouseholdView from './HostHouseholdView.svelte';
	import { Badge } from '#lib/components/ui/badge/index.ts';
	import {
		HOST_BABY_FEEDING,
		HOST_HEAL,
		HOST_OUTDOOR,
		HOST_SOCIALIZE,
		levelColor
	} from '#lib/constants/host.ts';
	import BooleanIcon from '#lib/components/icons/BooleanIcon.svelte';
	import SectionCard from '#lib/components/cards/SectionCard.svelte';
	import { HOST_SECTION_CONFIG } from '#lib/constants/host.ts';
	import type { HostFull } from '#lib/types/host.ts';

	// Ce que la FA peut accueillir : une carte par thème, sur deux colonnes (une seule sur téléphone).
	// Les deux cartes d'une même ligne ont la même hauteur (étirées par la grille).
	// Dans chaque carte, une ligne par info, la valeur à droite ; une phrase passe sous son libellé.
	interface Props {
		/** Ce que la fiche affiche seulement : une candidature (pas encore de FA) peut aussi le passer */
		host: Pick<
			HostFull,
			| 'space'
			| 'outdoor'
			| 'isStockFeed'
			| 'car'
			| 'hasAnimalsAtHome'
			| 'numberOfCatsAtHome'
			| 'numberOfDogsAtHome'
			| 'otherAnimalsAtHome'
			| 'adultsAtHome'
			| 'childrenAtHome'
			| 'heal'
			| 'socialize'
			| 'babyFeeding'
			| 'catAdult'
			| 'kittyAndKitten'
			| 'kitten'
		>;
	}

	let { host }: Props = $props();

	// Une ligne : le libellé à gauche, la valeur à droite, un trait fin au-dessus
	const ROW = 'flex items-center justify-between gap-3 border-t border-black/5 py-2 text-sm';
	const LABEL = 'text-muted-foreground';
	const VALUE = 'text-right font-semibold text-gray-900';

	const heal = $derived(HOST_HEAL[host.heal]);
	// « Soins lourds : pansements, suivi quotidien » → « pansements, suivi quotidien »
	const healDetail = $derived(heal?.label.split(' : ')[1] ?? null);
	/** « 2 au plus », ou « Non précisé » */
	const upTo = (n: number | null | undefined) => (n ? `${n} au plus` : 'Non précisé');
</script>

<section class="grid grid-cols-1 gap-4 sm:grid-cols-2">
	<!-- Zone d'accueil -->
	<SectionCard
		icon={HOST_SECTION_CONFIG.home.icon}
		title={HOST_SECTION_CONFIG.home.label}
		color={HOST_SECTION_CONFIG.home.color}
	>
		<div>
			<div class={ROW}>
				<span class={LABEL}>Surface</span>
				<span class={VALUE}>{host.space ? `${host.space} m²` : '—'}</span>
			</div>
			<div class={ROW}>
				<span class={LABEL}>Extérieur</span>
				<span class={VALUE}>{HOST_OUTDOOR[host.outdoor].label}</span>
			</div>
			<div class={ROW}>
				<span class={LABEL}>Voiture</span>
				<BooleanIcon value={host.car} />
			</div>
			<div class={ROW}>
				<span class={LABEL}>Stock de nourriture</span>
				<BooleanIcon value={host.isStockFeed} />
			</div>
		</div>
	</SectionCard>

	<!-- Capacités -->
	<SectionCard
		icon={HOST_SECTION_CONFIG.capacity.icon}
		title={HOST_SECTION_CONFIG.capacity.label}
		color={HOST_SECTION_CONFIG.capacity.color}
	>
		<div>
			<div class={ROW}>
				<span class={LABEL}>Soins</span>
				<span class="flex min-w-0 flex-wrap items-center justify-end gap-x-2 gap-y-1">
					<Badge class="h-fit text-xs {levelColor(heal)}" title={heal?.label}>{heal?.short}</Badge>
					{#if healDetail}
						<span class="text-right text-xs text-muted-foreground">{healDetail}</span>
					{/if}
				</span>
			</div>
			<div class={ROW}>
				<span class={LABEL}>Socialisation</span>
				<Badge
					class="h-fit text-xs {levelColor(HOST_SOCIALIZE[host.socialize])}"
					title={HOST_SOCIALIZE[host.socialize]?.label}
				>
					{HOST_SOCIALIZE[host.socialize]?.short}
				</Badge>
			</div>
			<div class={ROW}>
				<span class={LABEL}>Biberonnage</span>
				<Badge
					class="h-fit text-xs {levelColor(HOST_BABY_FEEDING[host.babyFeeding])}"
					title={HOST_BABY_FEEDING[host.babyFeeding]?.label}
				>
					{HOST_BABY_FEEDING[host.babyFeeding]?.short}
				</Badge>
			</div>
		</div>
	</SectionCard>

	<!-- Composition du foyer -->
	<HostHouseholdView data={host} />

	<!-- Type de chats -->
	<SectionCard
		icon={HOST_SECTION_CONFIG.cat.icon}
		title={HOST_SECTION_CONFIG.cat.label}
		color={HOST_SECTION_CONFIG.cat.color}
	>
		<div>
			<div class={ROW}>
				<span class={LABEL}>Chats adultes</span>
				<span class={VALUE}>{upTo(host.catAdult)}</span>
			</div>
			<div class={ROW}>
				<span class={LABEL}>Chatte avec sa portée</span>
				<BooleanIcon value={host.kittyAndKitten} />
			</div>
			<div class={ROW}>
				<span class={LABEL}>Chatons</span>
				<span class={VALUE}>{upTo(host.kitten)}</span>
			</div>
		</div>
	</SectionCard>

	<!-- Animaux : toute la largeur, la phrase « Autres » s'affiche en entier -->
	<SectionCard
		icon={HOST_SECTION_CONFIG.animals.icon}
		title={HOST_SECTION_CONFIG.animals.label}
		color={HOST_SECTION_CONFIG.animals.color}
		class="sm:col-span-2"
	>
		<div>
			<div class={ROW}>
				<span class={LABEL}>Animaux dans le foyer</span>
				<BooleanIcon value={host.hasAnimalsAtHome} />
			</div>
			{#if host.hasAnimalsAtHome}
				<div class={ROW}>
					<span class={LABEL}>Chats</span>
					<span class={VALUE}>{host.numberOfCatsAtHome || 0}</span>
				</div>
				<div class={ROW}>
					<span class={LABEL}>Chiens</span>
					<span class={VALUE}>{host.numberOfDogsAtHome || 0}</span>
				</div>
				{#if host.otherAnimalsAtHome}
					<div class="flex flex-col gap-0.5 border-t border-black/5 py-2 text-sm">
						<span class={LABEL}>Autres</span>
						<span class="whitespace-pre-line text-gray-900">{host.otherAnimalsAtHome}</span>
					</div>
				{/if}
			{/if}
		</div>
	</SectionCard>
</section>
