<script lang="ts">
	import { districtOf } from '#lib/utils/districts.ts';
	import { Badge } from '#lib/components/ui/badge/index.ts';
	import ContactButtons from '#lib/components/person/ContactButtons.svelte';
	import SectionCard from '#lib/components/cards/SectionCard.svelte';
	import { HOST_SECTION_CONFIG } from '#lib/constants/host.ts';
	import type { HostFull } from '#lib/types/host.ts';
	import { realEmail, realPhone } from '#lib/person/placeholderContact.ts';

	// Expérience (nombre de placements), adresse et contact d'une FA
	interface Props {
		host: HostFull;
	}

	let { host }: Props = $props();

	const district = $derived(districtOf(host.profil));

	const placementStats = $derived(host.placementStats || { long: 0, short: 0, total: 0 });
	// Une coordonnée provisoire (reprise des Sheets) n'est jamais affichée : « … à compléter »
	const phone = $derived(realPhone(host.profil.phone));
	const email = $derived(realEmail(host.profil.email));
</script>

<section class="grid grid-cols-1 gap-4 lg:grid-cols-5">
	<!-- Expérience -->
	<SectionCard
		icon={HOST_SECTION_CONFIG.Experience.icon}
		title={HOST_SECTION_CONFIG.Experience.label}
		color={HOST_SECTION_CONFIG.Experience.color}
	>
		<div class="ml-6 flex flex-wrap gap-2 lg:grid lg:gap-4">
			<Badge class="bg-purple-100 text-xs text-purple-800">
				🔵 Long : {placementStats.long}
			</Badge>
			<Badge class="bg-orange-100 text-xs text-orange-800">
				🟠 Relais : {placementStats.short}
			</Badge>
			<Badge class="bg-blue-100 text-xs text-blue-800">
				Total : {placementStats.total}
			</Badge>
		</div>
	</SectionCard>

	<div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-4">
		<!-- Adresse -->
		<SectionCard
			icon={HOST_SECTION_CONFIG.address.icon}
			title={HOST_SECTION_CONFIG.address.label}
			color={HOST_SECTION_CONFIG.address.color}
		>
			<div class="ml-6 space-y-2 text-sm">
				<div>
					<p class="font-medium text-muted-foreground">Rue</p>
					<p class="font-medium text-gray-900">{host.profil.address || '—'}</p>
				</div>
				<div class="flex flex-wrap gap-x-4 gap-y-2">
					<div>
						<p class="font-medium text-muted-foreground">Ville</p>
						<p class="font-medium text-gray-900">{host.profil.city || '—'}</p>
					</div>
					<div>
						<p class="font-medium text-muted-foreground">CP</p>
						<p class="font-medium text-gray-900">{host.profil.postalCode || '—'}</p>
					</div>
					<!-- Le quartier n'existe qu'à Montpellier -->
					{#if district}
						<div>
							<p class="font-medium text-muted-foreground">Quartier</p>
							<Badge variant="secondary" class="mt-1 h-fit text-xs">{district}</Badge>
						</div>
					{/if}
				</div>
			</div>
		</SectionCard>

		<!-- Contact -->
		<SectionCard
			icon={HOST_SECTION_CONFIG.contact.icon}
			title={HOST_SECTION_CONFIG.contact.label}
			color={HOST_SECTION_CONFIG.contact.color}
		>
			<!-- Les mêmes boutons que la fiche chat : sur ordinateur, « Appeler » montre le numéro -->
			<ContactButtons
				class="ml-6"
				firstName={host.profil.firstName}
				{phone}
				{email}
				showMissing
				stacked
			/>
		</SectionCard>
	</div>
</section>
