<script lang="ts">
	import { enhance } from '$app/forms';
	import { untrack } from 'svelte';
	import { page } from '$app/state';
	import * as Dialog from '#lib/components/ui/dialog/index.ts';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import SegmentedTabs from '#lib/components/tabs/SegmentedTabs.svelte';
	import { Check, Copy, Download, ExternalLink, LoaderCircle } from '@lucide/svelte';
	import { toast } from 'svelte-sonner';
	import type { NewsFull } from '#lib/types/news.ts';
	import { shareText, type SocialNetwork } from '#lib/news/shareTexts.ts';
	import { catVisual, coverVisual } from '#lib/news/shareVisuals.ts';

	// « Partager sur les réseaux » : tout est prêt pour Facebook et Instagram.
	// Le texte (modifiable), les visuels (la couverture titrée, + la photo de chaque chat pour une
	// News chats), Copier / Télécharger / Ouvrir Meta Business Suite, et les cases « Publié »
	// une fois la publication faite. La publication elle-même se fait dans Meta Business Suite.

	interface Props {
		open: boolean;
		news: NewsFull | null;
	}

	let { open = $bindable(false), news }: Props = $props();

	const NETWORKS = [
		{ key: 'facebook' as const, label: 'Facebook' },
		{ key: 'instagram' as const, label: 'Instagram' }
	];
	let network = $state<SocialNetwork>('facebook');

	// Les textes : préparés à l'ouverture, puis libres (on peut les retoucher avant de copier)
	let texts = $state<Record<SocialNetwork, string>>({ facebook: '', instagram: '' });

	// Les visuels : fabriqués à l'ouverture (JPG carrés), montrés en aperçu
	interface Visual {
		url: string;
		blob: Blob;
		name: string;
	}
	let visuals = $state<Visual[]>([]);
	let building = $state(false);
	/** Une News chats : au plus 9 chats (+ la couverture = 10, le maximum d'un carrousel) */
	const MAX_CATS = 9;

	const slug = (text: string) =>
		text
			.normalize('NFD')
			.replace(/[̀-ͯ]/g, '')
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, '-')
			.replace(/^-|-$/g, '')
			.slice(0, 40) || 'news';

	async function buildVisuals(current: NewsFull) {
		building = true;
		const made: Visual[] = [];
		try {
			const cover = await coverVisual(current.type, current.title);
			made.push({ url: URL.createObjectURL(cover), blob: cover, name: 'couverture' });
			if (current.type === 'NEWSCATS') {
				for (const cat of current.cats.filter((c) => c.media.length > 0).slice(0, MAX_CATS)) {
					try {
						const blob = await catVisual({
							id: cat.id,
							name: cat.name,
							focusX: cat.media[0]?.focalPointX,
							focusY: cat.media[0]?.focalPointY
						});
						made.push({ url: URL.createObjectURL(blob), blob, name: slug(cat.name ?? 'chat') });
					} catch {
						// Une photo indisponible : on passe au chat suivant
					}
				}
			}
		} catch {
			toast.error("Impossible de préparer l'image. Réessayez.");
		}
		visuals = made;
		building = false;
	}

	// À chaque ouverture (ou une autre news) : ses textes et ses visuels. Seulement l'ouverture
	// et l'id comptent : cocher « Publié » recharge la news, sans refaire les images ni effacer
	// le texte retouché.
	const newsId = $derived(news?.id ?? null);
	$effect(() => {
		if (!open || !newsId) return;
		const current = untrack(() => news);
		if (!current) return;
		texts = {
			facebook: shareText(
				current,
				'facebook',
				untrack(() => page.url.origin)
			),
			instagram: shareText(
				current,
				'instagram',
				untrack(() => page.url.origin)
			)
		};
		network = 'facebook';
		buildVisuals(current);
		return () => {
			for (const visual of untrack(() => visuals)) URL.revokeObjectURL(visual.url);
			visuals = [];
		};
	});

	async function copyText() {
		try {
			await navigator.clipboard.writeText(texts[network]);
			toast.success('Texte copié');
		} catch {
			toast.error('Copie impossible : sélectionnez le texte et copiez-le à la main');
		}
	}

	// Télécharger : un fichier par visuel (la couverture, puis un par chat)
	function downloadVisuals() {
		if (!news) return;
		visuals.forEach((visual, index) => {
			const link = document.createElement('a');
			link.href = visual.url;
			link.download = `pattounes-${slug(news.title)}-${index + 1}-${visual.name}.jpg`;
			link.click();
		});
	}

	const isShared = (key: SocialNetwork) =>
		!!(key === 'facebook' ? news?.facebookSharedAt : news?.instagramSharedAt);
	const sharedDate = (key: SocialNetwork) => {
		const date = key === 'facebook' ? news?.facebookSharedAt : news?.instagramSharedAt;
		return date ? new Date(date).toLocaleDateString('fr-FR') : null;
	};
</script>

<Dialog.Root bind:open>
	<Dialog.Content class="max-h-[92dvh] overflow-y-auto sm:max-w-3xl">
		<Dialog.Header>
			<Dialog.Title>Partager sur les réseaux</Dialog.Title>
			<Dialog.Description>
				Copiez le texte, téléchargez l'image, puis publiez dans Meta Business Suite (Facebook et
				Instagram en une fois). Cochez ensuite « Publié ».
			</Dialog.Description>
		</Dialog.Header>

		{#if news}
			<SegmentedTabs label="Réseau" bind:value={network} tabs={NETWORKS} />

			<div class="grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
				<!-- Les visuels -->
				<div class="flex flex-col gap-2">
					<p class="text-sm font-medium text-muted-foreground">
						{visuals.length > 1 ? `${visuals.length} images (carrousel)` : 'Image'}
					</p>
					{#if building}
						<div
							class="flex aspect-square items-center justify-center rounded-xl bg-muted text-sm text-muted-foreground"
						>
							<LoaderCircle class="mr-2 size-4 animate-spin" /> Préparation de l'image…
						</div>
					{:else if visuals[0]}
						<img
							src={visuals[0].url}
							alt="Aperçu : {news.title}"
							class="aspect-square w-full rounded-xl object-cover"
						/>
						{#if visuals.length > 1}
							<div class="flex gap-1.5 overflow-x-auto pb-1">
								{#each visuals.slice(1) as visual (visual.url)}
									<img src={visual.url} alt="" class="size-14 shrink-0 rounded-lg object-cover" />
								{/each}
							</div>
						{/if}
					{/if}
				</div>

				<!-- Le texte et les actions -->
				<div class="flex flex-col gap-3">
					<label for="share-text" class="text-sm font-medium text-muted-foreground">
						Texte pour {network === 'facebook' ? 'Facebook' : 'Instagram'} (modifiable)
					</label>
					<Textarea id="share-text" bind:value={texts[network]} rows={10} class="text-sm" />
					<div class="flex flex-wrap gap-2">
						<Button variant="outline" size="sm" onclick={copyText}>
							<Copy class="size-4" /> Copier le texte
						</Button>
						<Button
							variant="outline"
							size="sm"
							onclick={downloadVisuals}
							disabled={building || visuals.length === 0}
						>
							<Download class="size-4" />
							{visuals.length > 1 ? 'Télécharger les images' : "Télécharger l'image"}
						</Button>
						<Button
							variant="outline"
							size="sm"
							href="https://business.facebook.com/latest/composer"
							target="_blank"
							rel="noopener noreferrer"
						>
							<ExternalLink class="size-4" /> Ouvrir Meta Business Suite
						</Button>
					</div>
				</div>
			</div>

			<!-- Une fois publié : la trace dans l'appli (date du jour) -->
			<div class="flex flex-wrap items-center gap-x-6 gap-y-2 border-t pt-4 text-sm">
				<span class="text-muted-foreground">Une fois publié :</span>
				{#each NETWORKS as { key, label } (key)}
					<form method="POST" action="?/markShared" use:enhance class="flex items-center gap-2">
						<input type="hidden" name="newsId" value={news.id} />
						<input type="hidden" name="network" value={key} />
						<input type="hidden" name="shared" value={isShared(key) ? 'false' : 'true'} />
						<!-- La case : un bouton qui envoie le formulaire (cocher = maintenant, décocher = effacer) -->
						<button
							type="submit"
							role="checkbox"
							aria-checked={isShared(key)}
							class="flex items-center gap-2 rounded-md py-1"
						>
							<span
								aria-hidden="true"
								class="flex size-4 items-center justify-center rounded border {isShared(key)
									? 'border-green-600 bg-green-600 text-white'
									: 'border-input'}"
							>
								{#if isShared(key)}<Check class="size-3" />{/if}
							</span>
							Publié sur {label}
							{#if sharedDate(key)}<span class="text-muted-foreground">· {sharedDate(key)}</span
								>{/if}
						</button>
					</form>
				{/each}
				<Button class="ml-auto" onclick={() => (open = false)}>Terminé</Button>
			</div>
		{/if}
	</Dialog.Content>
</Dialog.Root>
