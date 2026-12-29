<script lang="ts">
	import { districtOf } from '#lib/utils/districts.ts';
	import { Badge } from '#lib/components/ui/badge/index.ts';
	import SectionCard from '#lib/components/cards/SectionCard.svelte';
	import ContactButtons from '#lib/components/person/ContactButtons.svelte';
	import { realEmail, realPhone } from '#lib/person/placeholderContact.ts';
	import { VOLUNTEER_SECTION_CONFIG } from '#lib/constants/volunteer.ts';
	import type { VolunteerWithRelations } from '#lib/types/volunteer.ts';

	// Expérience (chats suivis, adoptés), contact et adresse d'un bénévole
	interface Props {
		volunteer: VolunteerWithRelations;
	}

	let { volunteer }: Props = $props();

	const district = $derived(districtOf(volunteer.profil));

	const adoptedCatsCount = $derived(
		volunteer.cats.filter((catVolunteer) => catVolunteer.cat.status === 'ADOPTED').length
	);
</script>

<section class="grid grid-cols-1 gap-4 @lg:grid-cols-2 @3xl:grid-cols-8">
	<!-- Expérience -->
	<SectionCard
		icon={VOLUNTEER_SECTION_CONFIG.experience.icon}
		title={VOLUNTEER_SECTION_CONFIG.experience.label}
		color={VOLUNTEER_SECTION_CONFIG.experience.color}
		class="@3xl:col-span-2"
	>
		<div class="ml-6 grid gap-3">
			<div class="flex items-center justify-between gap-2">
				<span class="text-xs font-medium text-muted-foreground">Chats gérés</span>
				<Badge class="bg-blue-100 text-sm font-bold text-blue-800">{volunteer.cats.length}</Badge>
			</div>
			<div class="flex items-center justify-between gap-2">
				<span class="text-xs font-medium text-muted-foreground">Adoptions</span>
				<Badge class="bg-green-100 text-sm font-bold text-green-800">
					{adoptedCatsCount}
				</Badge>
			</div>
		</div>
	</SectionCard>

	<!-- Contact -->
	<SectionCard
		icon={VOLUNTEER_SECTION_CONFIG.contact.icon}
		title={VOLUNTEER_SECTION_CONFIG.contact.label}
		color={VOLUNTEER_SECTION_CONFIG.contact.color}
		class="@3xl:col-span-3"
	>
		<!-- Les mêmes boutons que la fiche chat : sur ordinateur, « Appeler » montre le numéro -->
		<ContactButtons
			class="ml-6"
			firstName={volunteer.profil.firstName}
			phone={realPhone(volunteer.profil.phone)}
			email={realEmail(volunteer.profil.email)}
			showMissing
			stacked
		/>
	</SectionCard>

	<!-- Adresse : pleine largeur en 2 colonnes, 3/8 en grand -->
	<SectionCard
		icon={VOLUNTEER_SECTION_CONFIG.address.icon}
		title={VOLUNTEER_SECTION_CONFIG.address.label}
		color={VOLUNTEER_SECTION_CONFIG.address.color}
		class="@lg:col-span-2 @3xl:col-span-3"
	>
		<div class="ml-6 space-y-2 text-sm">
			<div>
				<p class="font-medium text-muted-foreground">Rue</p>
				<p class="font-medium text-gray-900">{volunteer.profil.address || '—'}</p>
			</div>
			<div class="flex flex-wrap gap-x-6 gap-y-2">
				<div>
					<p class="font-medium text-muted-foreground">Ville</p>
					<p class="font-medium text-gray-900">{volunteer.profil.city || '—'}</p>
				</div>
				<div>
					<p class="font-medium text-muted-foreground">CP</p>
					<p class="font-medium text-gray-900">{volunteer.profil.postalCode || '—'}</p>
				</div>
				<!-- Le quartier n'existe qu'à Montpellier -->
				{#if district}
					<div>
						<p class="font-medium text-muted-foreground">Quartier</p>
						<Badge variant="secondary" class="mt-1 text-xs">{district}</Badge>
					</div>
				{/if}
			</div>
		</div>
	</SectionCard>
</section>
