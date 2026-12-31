<script lang="ts">
	import SectionCard from '#lib/components/cards/SectionCard.svelte';
	import InputField from '#lib/components/fields/InputField.svelte';
	import DatePicker from '#lib/components/fields/DatePicker.svelte';
	import { PERSON_MAX_YEARS, yearsAgo } from '#lib/utils/dateLimits.ts';
	import { PERSON_SECTION_CONFIG } from '#lib/constants/person.ts';

	// Section « Profil » d'une personne (bénévole, FA…) : prénom, nom, date de naissance.
	// Chaque champ est lié séparément (bind:firstName…) : le formulaire parent les range où il veut.
	interface Props {
		firstName: string;
		lastName: string;
		birthDate?: Date;
		/** false : pas de date de naissance (l'adoptant : on ne la demande pas, signalement n°32) */
		withBirthDate?: boolean;
		/** Un message par champ */
		errors?: Record<string, string | undefined>;
		disabled?: boolean;
		/** Largeur de la carte dans la grille du formulaire (ex : « @2xl:col-span-2 ») */
		class?: string;
	}

	let {
		firstName = $bindable(),
		lastName = $bindable(),
		birthDate = $bindable(),
		withBirthDate = true,
		errors = {},
		disabled = false,
		class: className = ''
	}: Props = $props();
</script>

<SectionCard
	icon={PERSON_SECTION_CONFIG.profile.icon}
	title={PERSON_SECTION_CONFIG.profile.label}
	color={PERSON_SECTION_CONFIG.profile.color}
	class={className}
>
	<!-- @container : 2 colonnes si la carte est assez large, 1 sinon (grilles de 4 cartes) -->
	<div class="@container">
		<div class="grid grid-cols-1 gap-4 @sm:grid-cols-2">
			<InputField
				id="firstName"
				name="firstName"
				label="Prénom"
				bind:value={firstName}
				error={errors.firstName}
				required
				size="sm"
				{disabled}
			/>
			<InputField
				id="lastName"
				name="lastName"
				label="Nom"
				bind:value={lastName}
				error={errors.lastName}
				required
				size="sm"
				{disabled}
			/>
			{#if withBirthDate}
				<DatePicker
					minValue={yearsAgo(PERSON_MAX_YEARS)}
					name="birthDate"
					value={birthDate}
					onSelect={(date) => (birthDate = date)}
					label="Date de naissance"
					error={errors.birthDate}
				/>
			{/if}
		</div>
	</div>
</SectionCard>
