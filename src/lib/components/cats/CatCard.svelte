<script lang="ts">
	import * as Card from '#lib/components/ui/card/index.js';
	import SexIcon from '#lib/components/cats/SexIcon.svelte';
	import type { CatListItem } from '#lib/types/cat.ts';
	import { focalPointStyle } from '#lib/utils/catHelpers.ts';
	import { getAgeBadge } from '#lib/utils/age.ts';
	import { truncate } from '#lib/utils/string.ts';
	import { publicMediaUrl } from '#lib/media/urls.ts';
	import LoadingImage from '#lib/components/media/LoadingImage.svelte';

	let { cat }: { cat: CatListItem } = $props();

	// Image principale : le load serveur filtre déjà sur isPrimary, on prend la première
	const primaryMedia = $derived(cat.media[0] ?? null);
	const imageSrc = $derived(
		primaryMedia ? publicMediaUrl(primaryMedia.file.storageKey) : '/img/logo.webp'
	);
	const imageStyle = $derived(focalPointStyle(primaryMedia));
</script>

<!-- pt-0 : la photo touche le haut de la carte (la carte ne le fait seule que pour une <img> directe) -->
<Card.Root
	class="flex h-full cursor-pointer flex-col overflow-hidden pt-0 transition duration-300 hover:scale-105"
>
	<!-- Squelette gris tant que la photo charge. Réservé : photo grisée + bandeau en diagonale -->
	<div class="relative overflow-hidden">
		<LoadingImage
			src={imageSrc}
			alt={cat.name ?? cat.catNumber}
			loading="lazy"
			wrapperClass="h-85 w-full"
			class="h-full w-full object-cover {cat.reservedAt ? 'grayscale' : ''}"
			style={imageStyle}
		/>
		{#if cat.reservedAt}
			<span
				class="pointer-events-none absolute top-1/2 left-1/2 w-[150%] -translate-x-1/2 -translate-y-1/2 -rotate-20 bg-primary py-2 text-center text-lg font-semibold tracking-[0.2em] text-primary-foreground uppercase shadow-md"
			>
				Réservé
			</span>
		{/if}
	</div>

	<Card.Header>
		<Card.Title>{cat.name ?? cat.catNumber}</Card.Title>
		<span class="flex items-center gap-2">
			<SexIcon sex={cat.sex} class="size-6" />
			{getAgeBadge(cat.birthDate)}
		</span>
	</Card.Header>

	<Card.Content class="flex flex-col gap-4">
		<p class="text-sm leading-relaxed text-muted-foreground">
			<!-- truncate ajoute déjà « … », seulement si le texte est coupé (avant : « .... ») -->
			{truncate(cat.description, 60)}
		</p>
	</Card.Content>
</Card.Root>
