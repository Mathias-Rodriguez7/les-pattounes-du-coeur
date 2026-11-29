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
	import {
		SHARE_NETWORKS,
		catListingText,
		shareText,
		type SocialNetwork
	} from '#lib/news/shareTexts.ts';
	import { getNewsImage } from '#lib/utils/newsImg.ts';

	// « Partager » : tout est prêt pour les réseaux sociaux (une publication par news) et les
	// sites d'annonces (une annonce par chat). Les images sont fournies BRUTES (sans titre ni
	// nom, sans recadrage) : la communication les met en forme dans sa charte Canva. Le texte
	// (modifiable), Copier / Télécharger / Ouvrir le site, puis les cases « Publié ».

	interface Props {
		open: boolean;
		news: NewsFull | null;
	}

	let { open = $bindable(false), news }: Props = $props();

	const SOCIAL_TABS = SHARE_NETWORKS.filter((item) => item.group === 'social').map(
		({ key, label }) => ({ key, label })
	);
	const LISTING_TABS = SHARE_NETWORKS.filter((item) => item.group === 'listing').map(
		({ key, label }) => ({ key, label })
	);
	let network = $state<SocialNetwork>('facebook');

	// Les textes : préparés à l'ouverture, puis libres (on peut les retoucher avant de copier)
	let texts = $state<Record<string, string>>({});
	// Sites d'annonces + News chats : une annonce par chat (la même pour les trois sites)
	let catTexts = $state<Record<string, string>>({});

	// Les images brutes : l'image du type de news, puis la photo principale de chaque chat
	interface Visual {
		url: string;
		blob: Blob;
		name: string;
		/** La photo d'un chat (absent : l'image de la news) */
		catId?: string;
	}
	let visuals = $state<Visual[]>([]);
	let building = $state(false);
	/** L'image montrée en grand (on clique une vignette pour la changer) */
	let selected = $state(0);
	/** Une News chats : au plus 9 chats (+ l'image de la news = 10, le maximum d'un carrousel) */
	const MAX_CATS = 9;

	const slug = (text: string) =>
		text
			.normalize('NFD')
			.replace(/[\u0300-\u036f]/g, '')
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, '-')
			.replace(/^-|-$/g, '')
			.slice(0, 40) || 'news';

	/** Une image du site (même origine), en fichier prêt à télécharger */
	async function fetchImage(src: string): Promise<Blob> {
		const response = await fetch(src);
		if (!response.ok) throw new Error(`Image indisponible : ${src}`);
		return response.blob();
	}

	async function buildVisuals(current: NewsFull) {
		building = true;
		const made: Visual[] = [];
		try {
			const cover = await fetchImage(getNewsImage(current.type));
			made.push({ url: URL.createObjectURL(cover), blob: cover, name: 'news' });
		} catch {
			// Pas d'image de news : les photos des chats suffisent
		}
		if (current.type === 'NEWSCATS') {
			for (const cat of current.cats.filter((c) => c.media.length > 0).slice(0, MAX_CATS)) {
				try {
					// La photo d'origine du chat, servie par le site (proxy cat-photo)
					const blob = await fetchImage(`/dashboard/news/cat-photo/${cat.id}`);
					made.push({
						url: URL.createObjectURL(blob),
						blob,
						name: slug(cat.name ?? 'chat'),
						catId: cat.id
					});
				} catch {
					// Une photo indisponible : on passe au chat suivant
				}
			}
		}
		if (made.length === 0) toast.error('Impossible de préparer les images. Réessayez.');
		visuals = made;
		selected = 0;
		building = false;
	}

	// À chaque ouverture (ou une autre news) : ses textes et ses images. Seulement l'ouverture
	// et l'id comptent : cocher « Publié » recharge la news, sans refaire les images ni effacer
	// le texte retouché.
	const newsId = $derived(news?.id ?? null);
	$effect(() => {
		if (!open || !newsId) return;
		const current = untrack(() => news);
		if (!current) return;
		const origin = untrack(() => page.url.origin);
		texts = Object.fromEntries(
			SHARE_NETWORKS.map((item) => [item.key, shareText(current, item.key, origin)])
		);
		catTexts = Object.fromEntries(current.cats.map((cat) => [cat.id, catListingText(cat, origin)]));
		network = 'facebook';
		buildVisuals(current);
		return () => {
			for (const visual of untrack(() => visuals)) URL.revokeObjectURL(visual.url);
			visuals = [];
		};
	});

	async function copy(text: string, what = 'Texte copié') {
		try {
			await navigator.clipboard.writeText(text);
			toast.success(what);
		} catch {
			toast.error('Copie impossible : sélectionnez le texte et copiez-le à la main');
		}
	}

	/** L'extension du fichier, d'après son type (les photos peuvent être en JPG, PNG, WebP…) */
	const extension = (blob: Blob) => blob.type.split('/')[1]?.replace('jpeg', 'jpg') || 'jpg';

	function download(visual: Visual, index: number) {
		if (!news) return;
		const link = document.createElement('a');
		link.href = visual.url;
		link.download = `pattounes-${slug(news.title)}-${index + 1}-${visual.name}.${extension(visual.blob)}`;
		link.click();
	}
	function downloadAll() {
		visuals.forEach((visual, index) => download(visual, index));
	}

	/** Le réseau affiché : son groupe, sa limite de caractères, où publier */
	const active = $derived(SHARE_NETWORKS.find((item) => item.key === network) ?? SHARE_NETWORKS[0]);
	/** Site d'annonces + News chats : une annonce par chat */
	const perCat = $derived(
		active.group === 'listing' && news?.type === 'NEWSCATS' && (news?.cats.length ?? 0) > 0
	);
	const length = $derived((texts[network] ?? '').length);
	/** On n'affiche la limite que quand elle peut gêner (Facebook : 63 206, jamais atteinte) */
	const showMax = $derived(active.maxLength < 5000);
	const catVisual = (catId: string) => visuals.findIndex((visual) => visual.catId === catId);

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
			<Dialog.Title>Partager « {news?.title ?? ''} »</Dialog.Title>
			<Dialog.Description>
				Les images sont brutes, à mettre en forme dans Canva. Copiez le texte, publiez sur le site
				choisi, puis cochez « Publié ».
			</Dialog.Description>
		</Dialog.Header>

		{#if news}
			<div class="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
				<!-- Les images brutes : un grand aperçu + les vignettes -->
				<section class="flex flex-col gap-3" aria-label="Images">
					<div class="flex items-baseline justify-between gap-2">
						<h3 class="text-sm font-semibold">
							{visuals.length > 1 ? `${visuals.length} images` : 'Image'}
							<span class="font-normal text-muted-foreground">· sans titre, pour Canva</span>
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
						<!-- L'aperçu montre l'image entière (rien n'est recadré au téléchargement) -->
						<img
							src={visuals[selected].url}
							alt="Image {selected + 1} : {news.title}"
							class="aspect-square w-full rounded-2xl bg-muted object-contain shadow-sm ring-1 ring-border"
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
						<Button variant="outline" onclick={downloadAll} disabled={visuals.length === 0}>
							<Download class="size-4" />
							{visuals.length > 1
								? `Télécharger les ${visuals.length} images`
								: "Télécharger l'image"}
						</Button>
					{/if}
				</section>

				<!-- Où publier, le texte, les étapes -->
				<section class="flex flex-col gap-4" aria-label="Texte et publication">
					<div class="flex flex-col gap-2">
						<p class="text-xs font-medium text-muted-foreground">Réseaux sociaux</p>
						<SegmentedTabs
							label="Réseau social"
							value={network}
							tabs={SOCIAL_TABS}
							onChange={(key) => (network = key)}
						/>
						<p class="mt-1 text-xs font-medium text-muted-foreground">
							Sites d'annonces · une annonce par chat
						</p>
						<SegmentedTabs
							label="Site d'annonces"
							value={network}
							tabs={LISTING_TABS}
							onChange={(key) => (network = key)}
						/>
					</div>

					{#if perCat}
						<!-- Une annonce par chat : son texte (modifiable) et sa photo -->
						<ul class="flex max-h-96 flex-col gap-3 overflow-y-auto pr-1">
							{#each news.cats as cat (cat.id)}
								{@const photo = catVisual(cat.id)}
								<li class="flex flex-col gap-2 rounded-xl border p-3">
									<div class="flex items-center gap-3">
										{#if photo !== -1}
											<img
												src={visuals[photo].url}
												alt=""
												class="size-10 shrink-0 rounded-lg object-cover"
											/>
										{/if}
										<p class="min-w-0 flex-1 truncate text-sm font-semibold">
											{cat.name ?? 'Chat sans nom'}
										</p>
										<Button
											size="sm"
											variant="outline"
											onclick={() =>
												copy(catTexts[cat.id] ?? '', `Annonce de ${cat.name ?? 'ce chat'} copiée`)}
										>
											<Copy class="size-4" /> Copier
										</Button>
										{#if photo !== -1}
											<Button
												size="sm"
												variant="outline"
												onclick={() => download(visuals[photo], photo)}
												aria-label="Télécharger la photo de {cat.name ?? 'ce chat'}"
											>
												<Download class="size-4" />
											</Button>
										{/if}
									</div>
									<Textarea
										bind:value={catTexts[cat.id]}
										rows={5}
										class="text-sm leading-relaxed"
										aria-label="Annonce de {cat.name ?? 'ce chat'}"
									/>
								</li>
							{/each}
						</ul>
					{:else}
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
					{/if}

					<!-- Les étapes, dans l'ordre -->
					<ol class="flex flex-wrap gap-2">
						{#if !perCat}
							<li class="min-w-fit flex-1">
								<Button
									variant="outline"
									class="w-full justify-start"
									onclick={() => copy(texts[network] ?? '')}
								>
									<span class="text-xs text-muted-foreground">1</span>
									<Copy class="size-4" /> Copier le texte
								</Button>
							</li>
						{/if}
						<li class="min-w-fit flex-1">
							<Button
								class="w-full justify-start"
								href={active.composer.href}
								target="_blank"
								rel="noopener noreferrer"
							>
								<span class="text-xs opacity-70">{perCat ? '' : '2'}</span>
								<ExternalLink class="size-4" />
								{perCat ? `Ouvrir ${active.composer.label}` : active.composer.label}
							</Button>
						</li>
					</ol>
				</section>
			</div>

			<Separator />

			<!-- Une fois publié : la trace dans l'appli (date du jour) -->
			<div class="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
				<span class="text-muted-foreground">Une fois publié :</span>
				{#each SHARE_NETWORKS as { key, label } (key)}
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
							{label}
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
