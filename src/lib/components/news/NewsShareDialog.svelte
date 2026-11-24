<script lang="ts">
	import { enhance } from '$app/forms';
	import { untrack } from 'svelte';
	import { page } from '$app/state';
	import * as Dialog from '#lib/components/ui/dialog/index.ts';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { Separator } from '#lib/components/ui/separator/index.js';
	import SegmentedTabs from '#lib/components/tabs/SegmentedTabs.svelte';
	import { Check, Copy, Download, ExternalLink, LoaderCircle } from '@lucide/svelte';
	import { toast } from 'svelte-sonner';
	import type { NewsFull } from '#lib/types/news.ts';
	import { SHARE_NETWORKS, shareText, type SocialNetwork } from '#lib/news/shareTexts.ts';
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

	const NETWORKS = SHARE_NETWORKS.map(({ key, label }) => ({ key, label }));
	let network = $state<SocialNetwork>('facebook');

	// Les textes : préparés à l'ouverture, puis libres (on peut les retoucher avant de copier)
	let texts = $state<Record<SocialNetwork, string>>({ facebook: '', instagram: '', tiktok: '' });

	// Les visuels : fabriqués à l'ouverture (JPG carrés), montrés en aperçu
	interface Visual {
		url: string;
		blob: Blob;
		name: string;
	}
	let visuals = $state<Visual[]>([]);
	let building = $state(false);
	/** Le visuel montré en grand (on clique une vignette pour le changer) */
	let selected = $state(0);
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
		selected = 0;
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
		const origin = untrack(() => page.url.origin);
		texts = {
			facebook: shareText(current, 'facebook', origin),
			instagram: shareText(current, 'instagram', origin),
			tiktok: shareText(current, 'tiktok', origin)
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

	/** Le réseau affiché : sa limite de caractères, où publier */
	const active = $derived(SHARE_NETWORKS.find((item) => item.key === network) ?? SHARE_NETWORKS[0]);
	const length = $derived(texts[network].length);
	/** On n'affiche la limite que quand elle peut gêner (Facebook : 63 206, jamais atteinte) */
	const showMax = $derived(active.maxLength < 10000);

	const sharedAt = (key: SocialNetwork) => {
		const field = SHARE_NETWORKS.find((item) => item.key === key)?.field;
		return field ? news?.[field] : null;
	};
	const isShared = (key: SocialNetwork) => !!sharedAt(key);
	const sharedDate = (key: SocialNetwork) => {
		const date = sharedAt(key);
		return date ? new Date(date).toLocaleDateString('fr-FR') : null;
	};
</script>

<Dialog.Root bind:open>
	<!-- La taille par défaut (md) bride à lg:max-w-lg : on remplace aussi le palier lg -->
	<Dialog.Content class="sm:max-w-3xl lg:max-w-5xl">
		<Dialog.Header>
			<Dialog.Title>Partager sur les réseaux</Dialog.Title>
			<Dialog.Description>
				Copiez le texte, téléchargez les images, puis publiez dans Meta Business Suite (Facebook et
				Instagram en une fois) ou dans TikTok. Cochez ensuite « Publié ».
			</Dialog.Description>
		</Dialog.Header>

		{#if news}
			<div class="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
				<!-- Les visuels : un grand aperçu + les vignettes du carrousel -->
				<section class="flex flex-col gap-3" aria-label="Images">
					<div class="flex items-baseline justify-between gap-2">
						<h3 class="text-sm font-semibold">
							{visuals.length > 1 ? `Carrousel · ${visuals.length} images` : 'Image'}
						</h3>
						{#if visuals.length > 1}
							<span class="text-xs text-muted-foreground tabular-nums">
								{selected + 1} / {visuals.length}
							</span>
						{/if}
					</div>
					{#if building}
						<div
							class="flex aspect-square items-center justify-center rounded-2xl bg-muted text-sm text-muted-foreground"
						>
							<LoaderCircle class="mr-2 size-4 animate-spin" /> Préparation des images…
						</div>
					{:else if visuals[selected]}
						<img
							src={visuals[selected].url}
							alt="Aperçu {selected + 1} : {news.title}"
							class="aspect-square w-full rounded-2xl object-cover shadow-sm ring-1 ring-border"
						/>
						{#if visuals.length > 1}
							<div class="grid grid-cols-5 gap-2">
								{#each visuals as visual, index (visual.url)}
									<button
										type="button"
										onclick={() => (selected = index)}
										aria-label="Voir l'image {index + 1}"
										aria-pressed={selected === index}
										class="overflow-hidden rounded-lg ring-offset-2 ring-offset-background transition {selected ===
										index
											? 'ring-2 ring-primary'
											: 'opacity-70 hover:opacity-100'}"
									>
										<img src={visual.url} alt="" class="aspect-square w-full object-cover" />
									</button>
								{/each}
							</div>
						{/if}
					{/if}
				</section>

				<!-- Le texte et les étapes -->
				<section class="flex flex-col gap-4" aria-label="Texte et publication">
					<SegmentedTabs label="Réseau" bind:value={network} tabs={NETWORKS} />

					<div class="flex flex-1 flex-col gap-1.5">
						<label for="share-text" class="text-sm font-semibold">
							Texte pour {active.label}
							<span class="font-normal text-muted-foreground">(modifiable)</span>
						</label>
						<Textarea
							id="share-text"
							bind:value={texts[network]}
							rows={12}
							class="min-h-64 flex-1 text-sm leading-relaxed"
						/>
						<p
							class="text-right text-xs tabular-nums {length > active.maxLength
								? 'text-destructive'
								: 'text-muted-foreground'}"
						>
							{length}{showMax ? ` / ${active.maxLength}` : ''} caractères
						</p>
					</div>

					<!-- Les 3 étapes, dans l'ordre -->
					<ol class="flex flex-wrap gap-2">
						<li class="min-w-fit flex-1">
							<Button variant="outline" class="w-full justify-start" onclick={copyText}>
								<span class="text-xs text-muted-foreground">1</span>
								<Copy class="size-4" /> Copier le texte
							</Button>
						</li>
						<li class="min-w-fit flex-1">
							<Button
								variant="outline"
								class="w-full justify-start"
								onclick={downloadVisuals}
								disabled={building || visuals.length === 0}
							>
								<span class="text-xs text-muted-foreground">2</span>
								<Download class="size-4" />
								{visuals.length > 1 ? 'Les images' : "L'image"}
							</Button>
						</li>
						<li class="min-w-fit flex-1">
							<Button
								class="w-full justify-start"
								href={active.composer.href}
								target="_blank"
								rel="noopener noreferrer"
							>
								<span class="text-xs opacity-70">3</span>
								<ExternalLink class="size-4" />
								{active.composer.label}
							</Button>
						</li>
					</ol>
				</section>
			</div>

			<Separator />

			<!-- Une fois publié : la trace dans l'appli (date du jour) -->
			<div class="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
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
				<Button variant="outline" class="ml-auto" onclick={() => (open = false)}>Terminé</Button>
			</div>
		{/if}
	</Dialog.Content>
</Dialog.Root>
