<script lang="ts">
	import * as Dialog from '#lib/components/ui/dialog/index.ts';
	import type { NewsFull } from '#lib/types/news.ts';
	import NewsCatDialog from '#lib/components/news/NewsCatDialog.svelte';
	import { formatDate } from '#lib/utils/date.ts';
	import DocumentPreview from '#lib/components/media/DocumentPreview.svelte';

	let { selectedNews }: { selectedNews: NewsFull | null } = $props();

	const pdf = $derived(selectedNews?.mediaFile ?? null);
	const content = $derived(selectedNews?.content?.trim() ?? '');

	// Avec un PDF, c'est lui l'essentiel : le texte n'est qu'une introduction, coupée à 3 lignes
	// (« Lire tout le texte » la déplie). Sans PDF, le texte est affiché en entier.
	const LONG_TEXT = 200;
	let expanded = $state(false);
	// Une autre news ouverte : le texte repart replié
	$effect(() => {
		void selectedNews?.id;
		expanded = false;
	});
	const clamped = $derived(!!pdf && content.length > LONG_TEXT && !expanded);
</script>

<Dialog.Content size="xl" class="bg-background">
	{#if selectedNews}
		<div>
			<!-- 🐱 MODE NEWSCATS -->
			{#if selectedNews.type === 'NEWSCATS'}
				<NewsCatDialog news={selectedNews} cats={selectedNews.cats} />
			{:else}
				<Dialog.Header class="flex justify-between p-6">
					<div class="flex justify-between">
						<Dialog.Title>{selectedNews.title}</Dialog.Title>
						<p class="text-sm opacity-70">{formatDate(selectedNews.createdAt)}</p>
					</div>
				</Dialog.Header>

				<!-- 📝 Le texte : introduction du PDF, ou toute la news s'il n'y a pas de PDF -->
				{#if content}
					<div class="px-6 pb-4">
						<p class="whitespace-pre-line text-muted-foreground {clamped ? 'line-clamp-3' : ''}">
							{content}
						</p>
						{#if pdf && content.length > LONG_TEXT}
							<button
								type="button"
								onclick={() => (expanded = !expanded)}
								aria-expanded={expanded}
								class="mt-1 text-sm text-primary-text underline underline-offset-4 transition-opacity hover:opacity-70"
							>
								{expanded ? 'Réduire le texte' : 'Lire tout le texte'}
							</button>
						{/if}
					</div>
				{/if}

				<!-- 📄 Le PDF, l'essentiel de la news. PC : lecteur intégré ; mobile : une carte qui
				     ouvre la visionneuse du téléphone -->
				{#if pdf}
					<DocumentPreview
						variant="embed"
						src={pdf.url}
						name={pdf.name ?? selectedNews.title}
						sizeBytes={pdf.sizeBytes}
						mimeType={pdf.mimeType}
					/>
				{/if}
			{/if}
		</div>
	{/if}
</Dialog.Content>
