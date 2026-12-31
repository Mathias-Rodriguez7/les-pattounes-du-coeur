<script lang="ts">
	import BooleanIcon from '#lib/components/icons/BooleanIcon.svelte';
	import SectionCard from '#lib/components/cards/SectionCard.svelte';
	import type { CatPublic } from '#lib/types/cat.ts';
	import { hairLabel, getLabel } from '#lib/utils/catHelpers.ts';
	import { formatAge } from '#lib/utils/age.ts';
	import { CAT_OUTDOOR_NEED, CAT_SECTION_CONFIG } from '#lib/constants/cat.ts';
	import CatDescription from '#lib/components/cats/CatDescription.svelte';
	import { publicHealth } from '#lib/cats/publicHealth.ts';

	// Profil, compatibilités, santé et description d'un chat : la fenêtre de la liste des
	// adoptions et la page du chat
	let {
		cat,
		columnsClass = 'grid-cols-3',
		withDescription = true
	}: { cat: CatPublic; columnsClass?: string; withDescription?: boolean } = $props();

	const compatibilities = $derived([
		{ key: 'dog', label: 'Chien', value: cat.isOkDog },
		{ key: 'cat', label: 'Chat', value: cat.isOkCat },
		{ key: 'child', label: 'Enfant', value: cat.isOkChild }
	]);

	// La santé selon les règles de l'association (identification et vermifuge toujours faits, etc.)
	const health = $derived(publicHealth(cat));
</script>

<!-- profil / santé -->
<section class="grid gap-4 {columnsClass}">
	<SectionCard
		icon={CAT_SECTION_CONFIG.profile.icon}
		title={CAT_SECTION_CONFIG.profile.label}
		color={CAT_SECTION_CONFIG.profile.color}
	>
		<div class="grid gap-3 text-sm">
			<div class="flex justify-between">
				<span class="text-muted-foreground">Nom</span><span>{cat.name ?? '—'}</span>
			</div>
			<div class="flex justify-between">
				<span class="text-muted-foreground">Âge</span><span>{formatAge(cat.birthDate)}</span>
			</div>
			<div class="flex justify-between">
				<span class="text-muted-foreground">Couleur</span><span>{cat.color ?? '—'}</span>
			</div>
			<div class="flex justify-between">
				<span class="text-muted-foreground">Poil</span><span
					>{getLabel(hairLabel, cat.hairLength)}</span
				>
			</div>
		</div>
	</SectionCard>

	<!-- COMPATIBILITÉS -->
	<SectionCard
		icon={CAT_SECTION_CONFIG.compatibility.icon}
		title={CAT_SECTION_CONFIG.compatibility.label}
		color={CAT_SECTION_CONFIG.compatibility.color}
	>
		<div class="grid gap-3 text-sm">
			{#each compatibilities as c (c.key)}
				<div class="flex justify-between">
					<span class="text-muted-foreground">{c.label}</span>
					<BooleanIcon value={c.value} />
				</div>
			{/each}
			<!-- Ce dont il a besoin dehors (non renseigné : le point d'interrogation, comme au-dessus) -->
			<div class="flex justify-between gap-3">
				<span class="text-muted-foreground">Extérieur</span>
				{#if cat.outdoorNeed}
					<span class="text-right">{CAT_OUTDOOR_NEED[cat.outdoorNeed].label}</span>
				{:else}
					<BooleanIcon value={null} />
				{/if}
			</div>
		</div>
	</SectionCard>

	<SectionCard
		icon={CAT_SECTION_CONFIG.health.icon}
		title={CAT_SECTION_CONFIG.health.label}
		color={CAT_SECTION_CONFIG.health.color}
	>
		<!-- Ce qui n'est pas encore fait est dit en clair (« Fait avant l'adoption »), sans croix rouge -->
		<div class="grid gap-3 text-sm">
			{#each health as line (line.key)}
				<div class="flex items-center justify-between gap-3">
					<span class="text-muted-foreground">{line.label}</span>
					{#if line.done}
						<BooleanIcon value={true} />
					{:else}
						<span class="text-right text-xs font-medium text-foreground">{line.note}</span>
					{/if}
				</div>
			{/each}
		</div>
	</SectionCard>
</section>

<!-- DESCRIPTION : la page du chat la place à côté de la photo (withDescription={false}) -->
{#if withDescription}
	<CatDescription description={cat.description} />
{/if}
