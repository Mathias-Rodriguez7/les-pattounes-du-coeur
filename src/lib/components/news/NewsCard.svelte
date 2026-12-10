<script lang="ts">
	import type { NewsType } from '@prisma/client';
	import * as Card from '#lib/components/ui/card/index.js';
	import { buttonVariants } from '#lib/components/ui/button/index.js';
	import { getNewsImage } from '#lib/utils/newsImg.ts';
	import { formatDate } from '#lib/utils/date.ts';

	interface Props {
		/** Seulement ce que la carte affiche : une news complète convient aussi */
		news: { title: string; type: NewsType; content: string | null; createdAt: Date };
	}

	let { news }: Props = $props();
</script>

<Card.Root class="flex h-full flex-col overflow-hidden transition duration-300 hover:scale-105">
	<div class="flex justify-center">
		<img src={getNewsImage(news.type)} alt={news.title ?? ''} class="size-60 object-contain" />
	</div>

	<Card.Header class="flex items-center justify-between">
		<Card.Title class="text-lg">{news.title}</Card.Title>
		<Card.Description class="text-xs">
			{formatDate(news.createdAt)}
		</Card.Description>
	</Card.Header>

	<Card.Content class="flex-1">
		<p class="line-clamp-3 text-sm text-muted-foreground">
			{news.content}
		</p>
	</Card.Content>

	<Card.Footer class="flex justify-end">
		<!-- Un texte qui RESSEMBLE à un bouton : toute la carte est déjà cliquable (bouton sur la page
		     News, lien sur l'accueil). Un vrai bouton dedans cassait la grille (signalement review). -->
		<span class={buttonVariants()}>Lire la suite</span>
	</Card.Footer>
</Card.Root>
