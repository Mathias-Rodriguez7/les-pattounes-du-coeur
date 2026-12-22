<script lang="ts">
	import { SECTION_SCROLL_MARGIN } from '#lib/components/layout/SectionNav.svelte';
	import SectionCard from '#lib/components/cards/SectionCard.svelte';
	import ContactTile from './ContactTile.svelte';
	import { formatDateNum } from '#lib/utils/date.ts';
	import { VOLUNTEER_ROLE_OPTIONS } from '#lib/constants/volunteer.ts';
	import { getLabel } from '#lib/utils/catHelpers.ts';
	import EntityLink from '#lib/components/links/EntityLink.svelte';
	import CatVolunteerCreateForm from '#lib/components/catVolunteer/CatVolunteerCreateForm.svelte';
	import CatVolunteerRemoveButton from '#lib/components/catVolunteer/CatVolunteerRemoveButton.svelte';
	import { CAT_SECTION_CONFIG } from '#lib/constants/cat.ts';
	import { truncate } from '#lib/utils/string.ts';
	import type { CatFull } from '#lib/types/cat.ts';
	import type { VolunteerBasic } from '#lib/types/volunteer.ts';

	// Section « Bénévoles référents » de la fiche d'un chat (toujours affichée, même après adoption)
	interface Props {
		cat: CatFull;
		/** Toutes les bénévoles : la liste du bouton « Associer » */
		volunteers: VolunteerBasic[];
		/** Seule l'admin associe ou retire une bénévole */
		isAdmin: boolean;
	}

	let { cat, volunteers, isAdmin }: Props = $props();

	const roleLabels = Object.fromEntries(VOLUNTEER_ROLE_OPTIONS.map((r) => [r.value, r.label]));

	// On garde le lien complet (volunteerId + profil) pour pouvoir le retirer. La plus ancienne
	// est la référente (celle qui reçoit les demandes d'adoption du chat : getCatReferentId)
	const assignedVolunteers = $derived(
		cat.volunteers
			.filter((cv) => cv.volunteer?.profil)
			.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
	);
	// Une place par bénévole sur la ligne : avec plusieurs, la section s'élargit et la section
	// FA passe dessous (maquette D)
	const places = $derived(Math.max(1, assignedVolunteers.length));
</script>

<!-- @container : le bouton « Ajouter » s'adapte à la largeur de la section, pas de l'écran -->
<!-- id : une tâche du dashboard ouvre la fiche ici (catTaskMode) -->
<div
	id="cat-benevoles"
	class="@container min-w-0 {SECTION_SCROLL_MARGIN}"
	style="flex: {places} 1 calc({places} * 15rem)"
>
	<SectionCard
		icon={CAT_SECTION_CONFIG.volunteer.icon}
		title={assignedVolunteers.length > 1 ? `Bénévoles (${assignedVolunteers.length})` : 'Bénévole'}
		color={CAT_SECTION_CONFIG.volunteer.color}
		class="h-full"
	>
		{#snippet action()}
			{#if isAdmin}
				<CatVolunteerCreateForm
					catId={cat.id}
					{volunteers}
					assignedVolunteerIds={assignedVolunteers.map((cv) => cv.volunteerId)}
				/>
			{/if}
		{/snippet}

		{#if assignedVolunteers.length > 0}
			<div class="grid grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] gap-2.5">
				{#each assignedVolunteers as cv, index (cv.volunteerId)}
					{@const profil = cv.volunteer.profil}
					<ContactTile
						badge={index === 0 ? 'Référente' : 'Bénévole'}
						badgeClass="bg-teal-200 text-teal-900"
						tileClass="border-teal-500 bg-teal-100"
						firstName={profil.firstName}
						date="depuis le {formatDateNum(cv.createdAt)}"
						phone={profil.phone}
						email={profil.email}
					>
						{#snippet name()}
							<EntityLink kind="volunteer" id={cv.volunteerId}>
								{profil.firstName}
								{truncate(profil.lastName, 1)}.
							</EntityLink>
						{/snippet}
						{#snippet details()}
							<!-- Son rôle dans l'asso (le téléphone et le mail sont dans les boutons) -->
							<span>{getLabel(roleLabels, cv.volunteer.role)}</span>
						{/snippet}
						{#snippet actions()}
							{#if isAdmin}
								<CatVolunteerRemoveButton
									catId={cat.id}
									volunteerId={cv.volunteerId}
									volunteerName={`${profil.firstName} ${profil.lastName}`}
								/>
							{/if}
						{/snippet}
					</ContactTile>
				{/each}
			</div>
		{:else}
			<p class="text-sm text-muted-foreground">Aucune bénévole associée à ce chat.</p>
		{/if}
	</SectionCard>
</div>
