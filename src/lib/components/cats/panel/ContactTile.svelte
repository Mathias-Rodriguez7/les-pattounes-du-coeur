<script lang="ts">
	import type { Snippet } from 'svelte';
	import { Mail, Phone } from '@lucide/svelte';
	import { buttonVariants } from '#lib/components/ui/button/index.js';

	// Une personne qui s'occupe du chat (bénévole ou FA), en carte : son rôle, son nom, une info
	// utile, et deux boutons pour la joindre. Les sections Bénévoles et FA de la fiche chat
	interface Props {
		/** Le rôle, en badge (« Référente », « FA classique »…) et sa couleur */
		badge: string;
		badgeClass: string;
		/** La bordure et le fond de la carte : une variante de la couleur de sa section
		 *  (comme les cartes des Documents, Maladies, Soins) */
		tileClass: string;
		/** Le nom (un lien vers sa fiche) */
		name: Snippet;
		/** Pour les boutons accessibles : « Appeler Léa » */
		firstName: string;
		phone?: string | null;
		email?: string | null;
		/** Sur la ligne du nom, à droite : une date (« depuis le 02/11/2026 ») */
		date?: string | null;
		/** Sous le nom : une ou deux lignes utiles (rôle, adresse…) */
		details?: Snippet;
		/** En haut à droite : modifier, retirer… (selon les droits) */
		actions?: Snippet;
		/** La place gardée pour ces actions à droite du badge : une icône (défaut), ou un bouton
		 *  avec du texte (« Traiter » d'une demande d'adoption) */
		actionsSpace?: string;
		/** À côté du badge : l'étape d'un placement (« En pause »…) */
		extraBadges?: Snippet;
		/** Tout en bas, sous Appeler / Écrire : les boutons d'étape d'un placement */
		footer?: Snippet;
	}

	let {
		badge,
		badgeClass,
		tileClass,
		name,
		date,
		firstName,
		phone,
		email,
		details,
		actions,
		actionsSpace = 'pr-9',
		extraBadges,
		footer
	}: Props = $props();

	// Sur ordinateur, « Appeler » ne compose rien : au clic, le bouton montre aussi le numéro
	// (à lire ou recopier). Sur téléphone, le même clic lance l'appel
	let showPhone = $state(false);

	// Le même style que les autres boutons de la fiche (« Ajouter », « Réserver »…)
	const buttonClass = buttonVariants({
		variant: 'outline',
		size: 'sm',
		class: 'min-w-0 flex-1 rounded-2xl whitespace-nowrap'
	});
</script>

<article class="relative flex min-w-0 flex-col gap-2 rounded-xl border p-3 text-sm {tileClass}">
	<!-- pr-9 : la place du bouton d'action, posé par-dessus en haut à droite -->
	<div class="flex items-start justify-between gap-2 {actions ? actionsSpace : ''}">
		<div class="flex flex-wrap items-center gap-1.5">
			<span class="rounded-md border border-black/10 px-2 py-0.5 text-xs font-semibold {badgeClass}"
				>{badge}</span
			>
			{@render extraBadges?.()}
		</div>
	</div>

	<div class="flex flex-wrap items-baseline justify-between gap-x-2">
		<p class="min-w-0 truncate text-base font-semibold">{@render name()}</p>
		{#if date}<span class="text-xs text-muted-foreground">{date}</span>{/if}
	</div>

	{#if details}
		<div class="grid gap-0.5 text-xs text-muted-foreground">{@render details()}</div>
	{/if}

	{#if phone || email}
		<div class="mt-auto flex gap-1.5 pt-1">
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
			{/if}
			{#if email}
				<a
					href="mailto:{email}"
					title={email}
					aria-label="Écrire à {firstName} ({email})"
					class={buttonClass}
				>
					<Mail class="size-4" aria-hidden="true" />
					Écrire
				</a>
			{/if}
		</div>
	{/if}
	{#if footer}
		<div class={phone || email ? '' : 'mt-auto pt-1'}>{@render footer()}</div>
	{/if}
	<!-- Posé par-dessus, hors du flux : modifier (FA) et retirer (bénévole) n'ont pas la même
	     taille de bouton, et la carte ne doit pas grandir pour autant (les cartes restent alignées) -->
	{#if actions}
		<div class="absolute top-1.5 right-1.5 flex items-center">{@render actions()}</div>
	{/if}
</article>
