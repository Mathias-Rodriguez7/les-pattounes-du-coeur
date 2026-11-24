<script lang="ts">
	import * as Card from '#lib/components/ui/card/index.js';
	import { Badge } from '#lib/components/ui/badge/index.ts';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { Separator } from '#lib/components/ui/separator/index.js';
	import Icon from '#lib/components/Icon.svelte';
	import { Globe, Pencil, Share2 } from '@lucide/svelte';
	import SocialIcon from '#lib/components/icons/SocialIcon.svelte';
	import { getGradientStyle } from '#lib/utils/iconThemes.ts';
	import { formatDate } from '#lib/utils/date.ts';
	import SectionCard from '../cards/SectionCard.svelte';
	import NewsEditForm from './NewsEditForm.svelte';
	import NewsCatsPanel from './NewsCatsPanel.svelte';
	import { NEWS_SECTION_CONFIG, NEWS_TYPE_CONFIG } from '#lib/constants/news.ts';
	import type { NewsFull, NewsEditData } from '#lib/types/news.ts';
	import MediaPreview from '../media/MediaPreview.svelte';

	interface Props {
		news: NewsFull | null;
		cats?: { id: string; name: string | null; catNumber: string | null }[];
		canEdit?: boolean;
		canDelete?: boolean;
		/** « Partager » : la page ouvre la fenêtre de partage sur les réseaux */
		onShare?: (newsId: string) => void;
	}

	const { news, cats = [], canEdit = false, canDelete = false, onShare }: Props = $props();

	const sharedOn = (date: Date | string | null | undefined) =>
		date ? new Date(date).toLocaleDateString('fr-FR') : null;

	let isEditing = $state(false);

	let editData = $state<NewsEditData>({
		title: '',
		content: '',
		type: 'NEWS',
		currentMedia: null,
		catIds: []
	});

	// Quand on sélectionne une autre news, on quitte le mode édition
	$effect(() => {
		void news?.id; // on "lit" l'id pour que l'effet se relance quand il change
		isEditing = false;
	});

	function startEditing() {
		if (!news) return;
		editData = {
			title: news.title,
			content: news.content ?? '',
			type: news.type,
			currentMedia: news.mediaFile,
			catIds: news.cats.map((cat) => cat.id) // les chats sont déjà aplatis par le load
		};
		isEditing = true;
	}

	// Les données à jour arrivent via update() dans NewsEditForm : on ne touche pas à la prop
	const handleSuccessfulSave = () => (isEditing = false);
	const handleCancelEdit = () => (isEditing = false);

	const currentType = $derived(
		news?.type && news.type in NEWS_TYPE_CONFIG
			? NEWS_TYPE_CONFIG[news.type]
			: NEWS_TYPE_CONFIG.NEWS
	);
</script>

{#if news}
	<Card.Root class="flex h-full flex-col">
		{#if !isEditing}
			<!-- ===== HEADER ===== -->
			<Card.Header>
				<div class="flex justify-between gap-2 lg:h-25">
					<div class="flex min-w-0 gap-4 lg:gap-8">
						<!-- Icône + type -->
						<div class="flex shrink-0 flex-col items-center justify-around gap-2">
							{#key news.type}
								<Icon
									name={currentType.icon}
									withWrapper={true}
									wrapperClass="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-2xl text-white shadow-lg"
									style="background: {getGradientStyle(currentType.theme)}"
									iconClass="h-5 w-5"
								/>
							{/key}
							<Badge class={currentType.color}>{currentType.label}</Badge>
						</div>

						<!-- Titre + date -->
						<div class="flex min-w-0 flex-col justify-around gap-1">
							<Card.Title class="text-lg wrap-break-word sm:text-xl lg:text-2xl">
								{news.title}
							</Card.Title>
							<Card.Description class="text-sm sm:text-base lg:text-xl">
								{formatDate(new Date(news.createdAt))}
							</Card.Description>
						</div>
					</div>

					{#if canEdit}
						<div class="shrink-0">
							<Button
								variant="ghost"
								size="icon"
								onclick={startEditing}
								aria-label="Modifier la news"
							>
								<Pencil class="h-5 w-5" />
							</Button>
						</div>
					{/if}
				</div>
			</Card.Header>

			<!-- ===== CONTENU ===== -->
			<Card.Content class="grid grid-cols-1 gap-6">
				<Separator />

				<!-- Où la news a été diffusée : le site (dès sa création), Facebook, Instagram -->
				<section aria-label="Diffusion" class="flex flex-wrap items-center gap-2 text-sm">
					<span class="mr-1 font-medium text-muted-foreground">Diffusion</span>
					<Badge class="bg-green-100 text-green-800">
						<Globe class="size-3.5" /> Site · {sharedOn(news.createdAt)}
					</Badge>
					{#each [{ network: 'facebook' as const, label: 'Facebook', date: news.facebookSharedAt }, { network: 'instagram' as const, label: 'Instagram', date: news.instagramSharedAt }] as item (item.network)}
						<Badge
							class={item.date ? 'bg-green-100 text-green-800' : 'bg-muted text-muted-foreground'}
						>
							<SocialIcon network={item.network} class="size-3.5" />
							{item.label} · {sharedOn(item.date) ?? 'pas encore'}
						</Badge>
					{/each}
					{#if canEdit && onShare}
						<Button size="sm" class="ml-auto" onclick={() => onShare(news.id)}>
							<Share2 class="size-4" /> Partager
						</Button>
					{/if}
				</section>

				<Separator />

				<section>
					<SectionCard
						icon={NEWS_SECTION_CONFIG.content.icon}
						title={NEWS_SECTION_CONFIG.content.label}
						color={NEWS_SECTION_CONFIG.content.color}
					>
						{#if news.content}
							<p class="text-sm wrap-break-word whitespace-pre-line text-gray-700 sm:ml-6">
								{news.content}
							</p>
						{:else}
							<p class="text-sm text-muted-foreground italic sm:ml-6">Aucun contenu</p>
						{/if}
					</SectionCard>
				</section>

				<Separator />

				{#if news.type === 'NEWSCATS'}
					<NewsCatsPanel cats={news.cats} />
				{:else}
					<SectionCard
						icon={NEWS_SECTION_CONFIG.media.icon}
						title={NEWS_SECTION_CONFIG.media.label}
						color={NEWS_SECTION_CONFIG.media.color}
					>
						{#if news.mediaFile}
							<MediaPreview
								src={news.mediaFile.url}
								mimeType={news.mediaFile.mimeType}
								sizeBytes={news.mediaFile.sizeBytes}
								name={news.mediaFile.name ?? news.title}
								alt={news.title}
								variant="embed"
							/>
						{:else}
							<p class="text-sm text-muted-foreground italic sm:ml-6">Aucun média</p>
						{/if}
					</SectionCard>
				{/if}
			</Card.Content>
		{:else}
			<!-- ===== MODE ÉDITION ===== -->
			<Card.Content class="grid grid-cols-1 gap-6">
				<NewsEditForm
					bind:editData
					newsId={news.id}
					{cats}
					{canDelete}
					onSuccess={handleSuccessfulSave}
					onCancel={handleCancelEdit}
				/>
			</Card.Content>
		{/if}
	</Card.Root>
{:else}
	<Card.Root class="flex h-full min-h-60 items-center justify-center">
		<Card.Content class="text-center text-muted-foreground">
			<Icon name="news" class="mx-auto mb-2 h-8 w-8 opacity-50" />
			<p class="text-sm">Sélectionnez une news</p>
		</Card.Content>
	</Card.Root>
{/if}
