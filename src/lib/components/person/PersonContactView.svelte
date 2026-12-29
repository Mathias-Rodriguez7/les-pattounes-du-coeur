<script lang="ts">
	import SectionCard from '#lib/components/cards/SectionCard.svelte';
	import ContactButtons from '#lib/components/person/ContactButtons.svelte';
	import { PERSON_SECTION_CONFIG } from '#lib/constants/person.ts';

	// Section « Contact » en LECTURE : les boutons Appeler / Écrire, comme sur les fiches
	// (sur ordinateur, « Appeler » montre le numéro ; sur téléphone, il lance l'appel)
	interface Props {
		phone?: string | null;
		email?: string | null;
		/** Pour les boutons accessibles : « Appeler Léa » */
		firstName?: string | null;
		/** Largeur de la carte dans la grille du panneau (ex : « @2xl:col-span-3 ») */
		class?: string;
	}

	let { phone, email, firstName, class: className = '' }: Props = $props();
</script>

<SectionCard
	icon={PERSON_SECTION_CONFIG.contact.icon}
	title={PERSON_SECTION_CONFIG.contact.label}
	color={PERSON_SECTION_CONFIG.contact.color}
	class={className}
>
	{#if phone || email}
		<ContactButtons class="ml-6" firstName={firstName || 'cette personne'} {phone} {email} />
	{:else}
		<p class="ml-6 text-sm text-muted-foreground">Aucun contact</p>
	{/if}
</SectionCard>
