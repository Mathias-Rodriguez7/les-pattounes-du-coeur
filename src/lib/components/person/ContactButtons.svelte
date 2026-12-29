<script lang="ts">
	import { Mail, Phone } from '@lucide/svelte';
	import { buttonVariants } from '#lib/components/ui/button/index.js';

	// Appeler / Écrire : deux boutons pour joindre une personne (fiche chat, fiche FA, fiche bénévole).
	// Sur ordinateur, « Appeler » ne compose rien : au clic, le bouton montre aussi le numéro
	// (à lire ou recopier). Sur téléphone, le même clic lance l'appel.
	interface Props {
		/** Pour les boutons accessibles : « Appeler Léa » */
		firstName: string;
		phone?: string | null;
		email?: string | null;
		/** Une coordonnée absente : « Téléphone à compléter » au lieu du bouton (fiches FA, bénévole).
		 *  Sans ça, le bouton est simplement absent (cartes de la fiche chat) */
		showMissing?: boolean;
		/** Un bouton par ligne, sur toute la largeur (fiches FA et bénévole) */
		stacked?: boolean;
		class?: string;
	}

	let {
		firstName,
		phone,
		email,
		showMissing = false,
		stacked = false,
		class: className = ''
	}: Props = $props();

	let showPhone = $state(false);

	// En ligne : chaque bouton part de 7rem et s'étire (le second passe dessous s'il manque de la place).
	// Empilés : toute la largeur (basis-28 donnerait alors 7rem de HAUTEUR)
	const sizing = $derived(stacked ? 'w-full' : 'flex-1 basis-28');
	// Le même style que les autres boutons des fiches (« Ajouter », « Réserver »…)
	const buttonClass = $derived(
		buttonVariants({
			variant: 'outline',
			size: 'sm',
			class: `${sizing} rounded-2xl whitespace-nowrap`
		})
	);
	const missingClass = $derived(
		`flex ${sizing} items-center justify-center gap-1.5 rounded-2xl border border-dashed border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-medium whitespace-nowrap text-amber-800`
	);
</script>

{#if phone || email || showMissing}
	<!-- Sans la place pour deux boutons, le second passe dessous (jamais de texte coupé) -->
	<div class="flex gap-1.5 {stacked ? 'flex-col' : 'flex-wrap'} {className}">
		{#if phone}
			<a
				href="tel:{phone}"
				title={phone}
				aria-label="Appeler {firstName} ({phone})"
				onclick={() => (showPhone = true)}
				class={buttonClass}
			>
				<Phone class="size-4 shrink-0" aria-hidden="true" />
				{showPhone ? phone : 'Appeler'}
			</a>
		{:else if showMissing}
			<span class={missingClass}>
				<Phone class="size-4 shrink-0" aria-hidden="true" />
				Tél. à compléter
			</span>
		{/if}
		{#if email}
			<a
				href="mailto:{email}"
				title={email}
				aria-label="Écrire à {firstName} ({email})"
				class={buttonClass}
			>
				<Mail class="size-4 shrink-0" aria-hidden="true" />
				Écrire
			</a>
		{:else if showMissing}
			<span class={missingClass}>
				<Mail class="size-4 shrink-0" aria-hidden="true" />
				Email à compléter
			</span>
		{/if}
	</div>
{/if}
