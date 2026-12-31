<script lang="ts">
	import { PAGE_INNER, PAGE_OUTER } from '#lib/constants/layout.ts';
	import { catParam, catPath, isCatParam } from '#lib/cats/catParam.ts';
	import Seo from '#lib/components/seo/Seo.svelte';
	import { publicMediaUrl } from '#lib/media/urls.ts';
	import { truncate } from '#lib/utils/string.ts';
	import { getAgeBadge } from '#lib/utils/age.ts';
	import { CAT_AGE } from '#lib/constants/cat.ts';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { foldText } from '#lib/utils/text.ts';
	import { toast } from 'svelte-sonner';
	import { resolve } from '$app/paths';
	import * as Dialog from '#lib/components/ui/dialog/index.ts';
	import { Button } from '#lib/components/ui/button/index.js';
	import TableToolbar from '#lib/components/tables/TableToolbar.svelte';
	import { filterChips } from '#lib/tables/filterChips.ts';
	import SelectField from '#lib/components/fields/SelectField.svelte';
	import CatCard from '#lib/components/cats/CatCard.svelte';
	import CatDialog from '#lib/components/cats/CatDialog.svelte';
	import AdoptionSteps from '#lib/components/adoptions/AdoptionSteps.svelte';
	import type { CatPublic } from '#lib/types/cat.ts';
	import { fade, fly } from '#lib/utils/motion.ts';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	let selectedCat = $state<CatPublic | null>(null);

	// Le chat d'un lien partagé (?cat=…), connu dès le rendu serveur : c'est lui que lisent
	// Facebook et WhatsApp pour l'aperçu (ils n'exécutent pas le JavaScript)
	const sharedCat = $derived(data.cats.find((cat) => isCatParam(cat, data.selectedCatId)) ?? null);
	const seoCat = $derived(selectedCat ?? sharedCat);
	const seoImage = $derived.by(() => {
		const photo = seoCat?.media.find((media) => media.file.type === 'IMAGE');
		return photo ? publicMediaUrl(photo.file.storageKey) : undefined;
	});
	let isOpen = $state(false);

	function openCat(cat: CatPublic) {
		selectedCat = cat;
		isOpen = true;
	}

	// ===== FILTRES : le même système que les tableaux du dashboard (valeur '' = pas de filtre) =====
	// Ils vivent aussi dans l'adresse (?q=…&age=…&sexe=…&ok=chiens,chats) : le retour arrière
	// et un lien partagé gardent la sélection (review frontend)
	const initial = page.url.searchParams;
	let search = $state(initial.get('q') ?? '');
	// Les valeurs de l'âge sont celles du badge des cartes (getAgeBadge) : filtre et badge disent pareil
	let ageFilter = $state(initial.get('age') ?? '');
	let sexFilter = $state(initial.get('sexe') ?? '');
	const SEX_OPTIONS = [
		{ value: 'MALE', label: 'Mâle' },
		{ value: 'FEMALE', label: 'Femelle' }
	];
	// L'extérieur : une liste (retour des clientes). « Indifférent » = pas de filtre.
	// Un chat dont on ne sait pas encore (accès extérieur non renseigné) n'apparaît dans aucun des deux
	const OUTSIDE_OPTIONS = [
		{ value: '', label: 'Indifférent' },
		{ value: 'besoin', label: 'A besoin d’un extérieur' },
		{ value: 'appartement', label: 'Peut vivre en appartement' }
	];
	const initialOutside = initial.get('exterieur') ?? '';
	let outsideFilter = $state(
		OUTSIDE_OPTIONS.some((option) => option.value === initialOutside) ? initialOutside : ''
	);
	// Les compatibilités : des boutons à activer (on ne cherche que les chats compatibles)
	const COMPAT = [
		{ key: 'okChild', label: 'OK enfants' },
		{ key: 'okDog', label: 'OK chiens' },
		{ key: 'okCat', label: 'OK chats' }
	] as const;
	type CompatKey = (typeof COMPAT)[number]['key'];
	const initialCompat = (initial.get('ok') ?? '').split(',');
	let compat = $state<Record<CompatKey, boolean>>({
		okChild: initialCompat.includes('okChild'),
		okDog: initialCompat.includes('okDog'),
		okCat: initialCompat.includes('okCat')
	});

	function resetFilters() {
		search = '';
		ageFilter = '';
		sexFilter = '';
		outsideFilter = '';
		compat = { okChild: false, okDog: false, okCat: false };
	}

	function matches(cat: CatPublic) {
		// Sans accents ni majuscules : « caline » trouve « Câline »
		const query = foldText(search);
		if (query && !foldText(cat.name).includes(query)) return false;
		if (ageFilter && getAgeBadge(cat.birthDate) !== ageFilter) return false;
		if (sexFilter && cat.sex !== sexFilter) return false;
		if (compat.okChild && !cat.isOkChild) return false;
		if (compat.okDog && !cat.isOkDog) return false;
		if (compat.okCat && !cat.isOkCat) return false;
		// « A besoin d'un extérieur » : balcon, terrasse ou jardin | « appartement » : pas besoin
		if (outsideFilter === 'besoin' && (cat.outdoorNeed ?? 'NONE') === 'NONE') return false;
		if (outsideFilter === 'appartement' && cat.outdoorNeed !== 'NONE') return false;
		return true;
	}

	const filteredCats = $derived(data.cats.filter(matches));

	// 24 chats d'abord, puis « Voir tous les chats » (test UX : ~90 chats d'affilée sur téléphone)
	const FIRST_PAGE = 24;
	let showAll = $state(false);
	const shownCats = $derived(showAll ? filteredCats : filteredCats.slice(0, FIRST_PAGE));
	const hiddenCount = $derived(filteredCats.length - shownCats.length);

	// L'adresse suit les filtres et le chat ouvert (replace : pas d'entrée d'historique par lettre tapée)
	function currentQuery(): string {
		// Construit puis lu tout de suite, dans la fonction : rien de réactif à suivre
		// eslint-disable-next-line svelte/prefer-svelte-reactivity
		const params = new URLSearchParams();
		if (search.trim()) params.set('q', search.trim());
		if (ageFilter) params.set('age', ageFilter);
		if (sexFilter) params.set('sexe', sexFilter);
		if (outsideFilter) params.set('exterieur', outsideFilter);
		const ok = COMPAT.filter((item) => compat[item.key]).map((item) => item.key);
		if (ok.length) params.set('ok', ok.join(','));
		if (selectedCat) params.set('cat', catParam(selectedCat));
		const query = params.toString();
		return query ? `?${query}` : '';
	}
	$effect(() => {
		const next = currentQuery();
		// L'adresse affichée (après un goto shallow, page.url ne change pas : SvelteKit 3)
		if (next === currentUrl().search) return;
		// {} et non page.state : c'est un objet réactif (proxy), que SvelteKit ne peut pas copier
		// (structuredClone) : la page plantait au premier filtre
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- resolve() + la query string
		void goto(`${resolve('adoptions/chat')}${next}`, { state: {}, shallow: true, replace: true });
	});

	// Combien de filtres jouent (la recherche à part) : la pastille du bouton « Filtres »
	const activeCount = $derived(
		(ageFilter ? 1 : 0) +
			(sexFilter ? 1 : 0) +
			(outsideFilter ? 1 : 0) +
			Object.values(compat).filter(Boolean).length
	);

	// -----------------------------
	// EFFECT (deep link)
	// -----------------------------
	$effect(() => {
		if (!data.selectedCatId) return;

		const cat = data.cats.find((c) => isCatParam(c, data.selectedCatId));

		if (cat) {
			selectedCat = cat;
			isOpen = true;
		} else {
			// Un lien vers un chat adopté ou retiré (lien partagé, ancien favori) : on le dit,
			// au lieu d'afficher la liste sans rien expliquer (review frontend)
			toast.info('Ce chat a trouvé une famille ou n’est plus à l’adoption.', {
				description: 'Découvrez les autres chats qui attendent une famille !'
			});
		}
	});
	import PageHeader from '#lib/components/layout/PageHeader.svelte';
	import { currentUrl } from '#lib/navigation/entityLink.ts';

	// Les filtres actifs en puces sous la recherche (« Âge : Junior × »)
	const chips = $derived([
		...filterChips([
			{ name: 'Âge', value: ageFilter, options: CAT_AGE, clear: () => (ageFilter = '') },
			{ name: 'Sexe', value: sexFilter, options: SEX_OPTIONS, clear: () => (sexFilter = '') },
			{
				name: 'Extérieur',
				value: outsideFilter,
				options: OUTSIDE_OPTIONS,
				clear: () => (outsideFilter = '')
			}
		]),
		...COMPAT.filter((item) => compat[item.key]).map((item) => ({
			label: item.label,
			clear: () => (compat[item.key] = false)
		}))
	]);
</script>

<!-- Une fiche ouverte (ou un lien partagé ?cat=…) : son nom, sa description et sa photo
     dans l'onglet et dans l'aperçu du lien ; l'adresse officielle est alors la page du chat -->
<Seo
	title={seoCat?.name
		? `${seoCat.name}, à l’adoption – Les Pattounes du Cœur`
		: 'Chats à adopter – Les Pattounes du Cœur'}
	description={seoCat
		? truncate(
				seoCat.description?.trim() ||
					`${seoCat.name ?? 'Ce chat'} attend une famille à Montpellier et alentours.`,
				160
			)
		: 'Les chats de l’association Les Pattounes du Cœur qui attendent une famille, à Montpellier et alentours.'}
	image={seoImage}
	imageAlt={seoCat?.name ? `Photo de ${seoCat.name}` : undefined}
	canonicalPath={seoCat ? catPath(seoCat) : undefined}
/>

<div in:fade={{ duration: 200 }} class={PAGE_OUTER}>
	<div in:fly={{ y: 20, duration: 300 }} class={`${PAGE_INNER} flex flex-col gap-6`}>
		<PageHeader title="Ils attendent leur famille" />

		<AdoptionSteps />

		<!-- Recherche + bouton Filtres : comme dans les tableaux du dashboard -->
		<div class="rounded-3xl bg-card p-4 shadow-sm">
			<TableToolbar
				bind:search
				searchPlaceholder="Rechercher par nom…"
				searchLabel="Rechercher un chat par son nom"
				onReset={resetFilters}
				searchClass="w-full sm:ml-auto sm:w-72"
				{chips}
			>
				{#snippet filters()}
					<SelectField
						id="adopt-filter-age"
						label=""
						options={CAT_AGE}
						bind:value={ageFilter}
						placeholder="Âge"
						class="w-full sm:w-44"
					/>
					<SelectField
						id="adopt-filter-sex"
						label=""
						options={SEX_OPTIONS}
						bind:value={sexFilter}
						placeholder="Sexe"
						class="w-full sm:w-44"
					/>
					<SelectField
						id="adopt-filter-outside"
						label=""
						options={OUTSIDE_OPTIONS}
						bind:value={outsideFilter}
						placeholder="Extérieur"
						class="w-full sm:w-72"
					/>
					{#each COMPAT as item (item.key)}
						<Button
							size="sm"
							variant={compat[item.key] ? 'default' : 'outline'}
							class="rounded-2xl"
							aria-pressed={compat[item.key]}
							onclick={() => (compat[item.key] = !compat[item.key])}
						>
							{item.label}
						</Button>
					{/each}
				{/snippet}
			</TableToolbar>
		</div>

		<!-- Le nombre de chats affichés, annoncé aux lecteurs d'écran quand il change -->
		<p class="-mt-2 text-sm text-muted-foreground" aria-live="polite">
			{#if activeCount === 0 && !search.trim()}
				{filteredCats.length}
				{filteredCats.length > 1 ? 'chats attendent' : 'chat attend'} une famille
			{:else}
				{filteredCats.length}
				{filteredCats.length > 1 ? 'chats correspondent' : 'chat correspond'} à vos critères
			{/if}
		</p>

		<!-- GRID -->
		<section class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
			{#each shownCats as cat (cat.id)}
				<button type="button" class="w-full text-left" onclick={() => openCat(cat)}>
					<CatCard {cat} />
				</button>
			{:else}
				<div
					class="col-span-full flex flex-col items-center justify-center gap-4 py-20 text-center"
				>
					<img src="/img/3.cats.jpg" alt="" class="h-40" />
					<h2 class="text-xl font-semibold">Aucun chat trouvé</h2>
					<p class="text-muted-foreground text-sm">
						Essayez de modifier ou de réinitialiser vos filtres.
					</p>
					<button
						type="button"
						onclick={resetFilters}
						class="text-primary-text text-sm underline underline-offset-4 hover:opacity-70 transition-opacity"
					>
						Réinitialiser les filtres
					</button>
				</div>
			{/each}
		</section>

		{#if hiddenCount > 0}
			<Button variant="outline" class="self-center bg-white" onclick={() => (showAll = true)}>
				Voir tous les chats ({hiddenCount} de plus)
			</Button>
		{/if}

		<!-- DIALOG -->
		<Dialog.Root
			bind:open={isOpen}
			onOpenChange={(v) => {
				isOpen = v;

				if (!v) {
					// L'adresse perd le chat (l'effet garde les filtres)
					selectedCat = null;
				}
			}}
		>
			<CatDialog {selectedCat} />
		</Dialog.Root>
	</div>
</div>
