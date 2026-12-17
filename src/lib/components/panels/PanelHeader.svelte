<script lang="ts">
	import type { Component, Snippet } from 'svelte';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { Pencil } from '@lucide/svelte';
	import { Separator } from '#lib/components/ui/separator/index.js';

	// L'EN-TÊTE COMMUN des fiches (formulaires, chat, FA, bénévole, SOS) : toujours la même
	// structure, quoi qu'elle contienne, pour qu'il ne se déforme pas d'un cas à l'autre.
	//   [avatar] 1. le nom (+ âge, étoile…)            le crayon
	//            2. les badges (statut, type, signaux)
	//            3. une ligne d'infos (date, qui suit…)
	//   4. ─────────────────────────────────────────────
	//      les actions secondaires …        l'action principale (à droite)
	interface Props {
		title: string;
		/** L'icône de la tuile de gauche, et ses couleurs (« bg-teal-100 text-teal-700 ») */
		icon?: Component<{ class?: string }>;
		iconClass?: string;
		/** À la place de l'icône : une photo (le chat) */
		avatar?: Snippet;
		/** À côté du nom : l'âge, l'étoile « aussi bénévole »… */
		titleExtra?: Snippet;
		badges?: Snippet;
		/** La ligne d'infos : des PanelMetaItem */
		meta?: Snippet;
		/** Les actions secondaires, à gauche de la barre */
		actions?: Snippet;
		/** L'action principale, à droite de la barre */
		primary?: Snippet;
		/** Au-dessus de tout (ex : « Retour à la fiche du chat ») */
		before?: Snippet;
		onEdit?: () => void;
		editLabel?: string;
		/** Vrai : les actions vont au bout de la ligne d'infos, à droite, sans trait
		 *  (à côté d'une grande photo : pas de ligne en plus, pas de vide) */
		actionsInline?: boolean;
		/** Faux : pas de barre d'actions (ses boutons ne s'affichent pas dans ce cas) */
		hasActions?: boolean;
		/** Classes en plus : de l'en-tête, et de la colonne des infos (ex : la fiche Chat) */
		class?: string;
		contentClass?: string;
	}

	let {
		title,
		icon,
		iconClass = 'bg-muted text-muted-foreground',
		avatar,
		titleExtra,
		badges,
		meta,
		actions,
		primary,
		before,
		onEdit,
		editLabel = 'Modifier',
		hasActions = true,
		actionsInline = false,
		class: className = '',
		contentClass = ''
	}: Props = $props();

	const Icon = $derived(icon);
</script>

<Card.Header class="gap-0 {className}">
	{@render before?.()}

	<div class="flex items-start gap-4">
		{#if avatar}
			{@render avatar()}
		{:else if Icon}
			<span
				aria-hidden="true"
				class="flex size-12 shrink-0 items-center justify-center rounded-2xl {iconClass}"
			>
				<Icon class="size-6" />
			</span>
		{/if}

		<div class="min-w-0 flex-1 {contentClass}">
			<!-- 1. Le nom, et le crayon toujours à droite -->
			<div class="flex items-start gap-2">
				<div class="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
					<!-- À la ligne plutôt que coupé (…) : sur téléphone, pas de survol pour lire la suite -->
					<Card.Title class="min-w-0 text-xl wrap-break-word sm:text-2xl">{title}</Card.Title>
					{@render titleExtra?.()}
				</div>
				{#if onEdit}
					<Button
						variant="ghost"
						size="icon"
						onclick={onEdit}
						aria-label={editLabel}
						title={editLabel}
						class="-mt-1 shrink-0"
					>
						<Pencil class="size-5" />
					</Button>
				{/if}
			</div>

			<!-- 2. Les badges -->
			{#if badges}
				<div class="mt-2 flex flex-wrap items-center gap-1.5">{@render badges()}</div>
			{/if}

			<!-- 3. La ligne d'infos (et, à côté d'une photo, les actions au bout, à droite) -->
			{#if meta || (actionsInline && hasActions && (actions || primary))}
				<div class="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
					<div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
						{@render meta?.()}
					</div>
					{#if actionsInline && hasActions && (actions || primary)}
						<div class="ml-auto flex flex-wrap items-center gap-2">
							{@render actions?.()}
							{@render primary?.()}
						</div>
					{/if}
				</div>
			{/if}
		</div>
	</div>

	<!-- 4. Les actions : les secondaires à gauche, la principale à droite -->
	{#if !actionsInline && hasActions && (actions || primary)}
		<Separator class="mt-4" />
		<div class="mt-4 flex flex-wrap items-center gap-2">
			{@render actions?.()}
			{#if primary}
				<div class="ml-auto flex flex-wrap items-center gap-2">{@render primary()}</div>
			{/if}
		</div>
	{/if}
</Card.Header>
