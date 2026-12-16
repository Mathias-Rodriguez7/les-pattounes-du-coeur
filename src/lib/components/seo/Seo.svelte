<script lang="ts">
	import { page } from '$app/state';

	// L'en-tête d'une page publique : titre, description, adresse officielle (canonical) et
	// l'aperçu quand on partage le lien (Open Graph : Facebook, WhatsApp, LinkedIn… ; Twitter/X)
	interface Props {
		/** Le titre complet de l'onglet (« … – Les Pattounes du Cœur ») */
		title: string;
		description: string;
		/** L'image de l'aperçu : un chemin du site (/img/…) ou une adresse complète (photo R2) */
		image?: string;
		imageAlt?: string;
		/** Les paramètres de l'adresse qui désignent un contenu (?cat=…) : gardés dans le canonical */
		keepParams?: string[];
		/** Une autre adresse officielle (la fenêtre d'un chat dans la liste → la page du chat) */
		canonicalPath?: string;
		/** Page à ne pas référencer (formulaire propre à un chat, par exemple) */
		noindex?: boolean;
	}

	let {
		title,
		description,
		image = '/img/og-default.jpg',
		imageAlt = 'Les Pattounes du Cœur, association de protection des chats à Montpellier',
		keepParams = [],
		canonicalPath,
		noindex = false
	}: Props = $props();

	const SITE_NAME = 'Les Pattounes du Cœur';

	// L'adresse officielle : sans les filtres ni le reste (?sexe=…, ?q=…), qui feraient
	// autant de « pages » en double pour les moteurs de recherche
	const canonical = $derived.by(() => {
		if (canonicalPath) return new URL(canonicalPath, page.url.origin).href;
		const url = new URL(page.url.pathname, page.url.origin);
		for (const name of keepParams) {
			const value = page.url.searchParams.get(name);
			if (value) url.searchParams.set(name, value);
		}
		return url.href;
	});

	// Les aperçus exigent une adresse complète
	const imageUrl = $derived(new URL(image, page.url.origin).href);
</script>

<svelte:head>
	<title>{title}</title>
	<meta name="description" content={description} />
	<link rel="canonical" href={canonical} />
	{#if noindex}<meta name="robots" content="noindex" />{/if}

	<meta property="og:type" content="website" />
	<meta property="og:site_name" content={SITE_NAME} />
	<meta property="og:locale" content="fr_FR" />
	<meta property="og:title" content={title} />
	<meta property="og:description" content={description} />
	<meta property="og:url" content={canonical} />
	<meta property="og:image" content={imageUrl} />
	<meta property="og:image:alt" content={imageAlt} />

	<meta name="twitter:card" content="summary_large_image" />
</svelte:head>
