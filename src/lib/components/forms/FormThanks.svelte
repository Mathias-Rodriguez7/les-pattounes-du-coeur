<script lang="ts">
	import { Button } from '#lib/components/ui/button/index.js';
	import { Check, ExternalLink } from '@lucide/svelte';
	import { CONFIRMATIONS, type ConfirmationKind } from '#lib/constants/formConfirmations.ts';

	// L'écran « Et maintenant ? » après un formulaire du site public : merci, ce qui se passe
	// ensuite, et le mail de confirmation. Les mêmes textes que le mail (formConfirmations.ts).
	interface Props {
		kind: ConfirmationKind;
		/** « Fermer » (une fenêtre) ; absent : pas de bouton */
		onClose?: () => void;
		/** « Faire une autre demande » ; absent : pas de bouton */
		onAgain?: () => void;
		againLabel?: string;
		/** Un autre bouton à la place de « Fermer » (ex : revenir à la liste des chats) */
		closeLabel?: string;
	}

	let {
		kind,
		onClose,
		onAgain,
		againLabel = 'Faire une autre demande',
		closeLabel = 'Fermer'
	}: Props = $props();

	const texts = $derived(CONFIRMATIONS[kind]);
	const tip = $derived('tip' in texts ? texts.tip : undefined);
	const links = $derived('links' in texts ? texts.links : []);

	// Le titre reçoit le focus : le lecteur d'écran annonce que c'est envoyé
	let heading = $state<HTMLHeadingElement>();
	$effect(() => {
		heading?.focus();
	});
</script>

<div class="grid gap-4 py-2 text-center" role="status">
	<div
		class="mx-auto flex size-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-800"
		aria-hidden="true"
	>
		<Check class="size-6" />
	</div>
	<div>
		<h2 bind:this={heading} tabindex="-1" class="text-xl font-semibold outline-none">
			{texts.title}
		</h2>
		<p class="mt-1 text-sm text-muted-foreground">Un email de confirmation vous a été envoyé.</p>
	</div>

	<div class="rounded-xl bg-muted/60 p-4 text-left text-sm leading-relaxed">
		<p class="mb-1 font-semibold">Et maintenant ?</p>
		<ol class="grid list-decimal gap-1 pl-5">
			{#each texts.steps as step (step)}<li>{step}</li>{/each}
		</ol>
		{#if tip}<p class="mt-3">{tip}</p>{/if}
	</div>

	{#if links.length > 0}
		<div class="flex flex-wrap justify-center gap-2">
			<!-- Des sites externes : pas des routes de l'appli -->
			<!-- eslint-disable svelte/no-navigation-without-resolve -->
			{#each links as link (link.url)}
				<a
					href={link.url}
					target="_blank"
					rel="noopener noreferrer"
					class="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-sm font-medium text-primary-text hover:bg-muted"
				>
					{link.label}
					<ExternalLink class="size-3.5" aria-hidden="true" />
					<span class="sr-only">(nouvel onglet)</span>
				</a>
			{/each}
			<!-- eslint-enable svelte/no-navigation-without-resolve -->
		</div>
	{/if}

	{#if onAgain || onClose}
		<div class="flex flex-wrap justify-center gap-2">
			{#if onAgain}<Button variant="outline" onclick={onAgain}>{againLabel}</Button>{/if}
			{#if onClose}<Button onclick={onClose}>{closeLabel}</Button>{/if}
		</div>
	{/if}
</div>
