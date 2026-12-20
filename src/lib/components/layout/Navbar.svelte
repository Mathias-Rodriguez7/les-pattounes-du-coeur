<script lang="ts">
	import * as NavigationMenu from '#lib/components/ui/navigation-menu/index.js';
	import * as Sheet from '#lib/components/ui/sheet/index.js';
	import { page } from '$app/state';
	import { afterNavigate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import {
		Menu,
		Heart,
		FileText,
		Info,
		Newspaper,
		BookOpen,
		ShoppingBag,
		Mail,
		House,
		Package,
		HeartHandshake,
		Cat,
		Siren,
		ExternalLink
	} from '@lucide/svelte';
	import { tick, type Component } from 'svelte';
	import LoginForm from '#lib/components/auth/LoginForm.svelte';
	import { Separator } from '#lib/components/ui/separator/index.js';
	import PawPrint from '#lib/components/icons/PawPrint.svelte';
	import { PUBLIC_PAGES, SHOP } from '#lib/navigation/publicNav.ts';

	// LE CHEMIN : de la rue au foyer. Des empreintes traversent la barre, de la gauche jusqu'à
	// la maison où dort le chat (la connexion, cachée). Le logo est posé au centre ; en défilant,
	// il rentre dans la barre (qui s'affine).
	// L'empreinte rose marque la rubrique en cours, et suit la souris : le chemin se colore jusqu'à elle.

	let {
		adoptableCatsCount = 0,
		loggedIn = false
	}: {
		/** Les chats visibles et disponibles : affichés dans le sous-menu « Adoptions » */
		adoptableCatsCount?: number;
		/** Une bénévole connectée : le chat endormi la ramène à l'outil (pas de connexion à refaire) */
		loggedIn?: boolean;
	} = $props();

	// Le chat endormi : un lien vers l'outil si on est connectée, sinon un bouton qui ouvre la connexion
	const catHouse = $derived(
		loggedIn
			? { label: 'Mon espace bénévole', title: 'Retour à mon espace' }
			: { label: 'Espace bénévole', title: 'Psst… espace bénévole' }
	);

	let mobileMenuOpen = $state(false);
	let loginOpen = $state(false);

	// Ferme tous les menus à chaque changement de page
	afterNavigate(({ shallow, type }) => {
		if (shallow && type === 'goto') return;
		mobileMenuOpen = false;
		loginOpen = false;
	});

	// Le logo rentre dans la barre dès qu'on a un peu défilé
	let scrollY = $state(0);
	const scrolled = $derived(scrollY > 24);

	// La rubrique en cours est surlignée
	const path = $derived(page.url.pathname);
	const isIn = (prefix: string) => path === prefix || path.startsWith(`${prefix}/`);
	const isCurrent = (href: string) => !href.startsWith('http') && path === href.split('#')[0];

	interface NavLink {
		href: string;
		label: string;
		description: string;
		icon: Component<{ class?: string }>;
		iconClass?: string;
		external?: boolean;
	}

	const adoptionLinks = $derived<NavLink[]>([
		{
			href: `/${PUBLIC_PAGES.cats.path}`,
			label: PUBLIC_PAGES.cats.label,
			description:
				adoptableCatsCount > 1
					? `${adoptableCatsCount} chats attendent une famille`
					: adoptableCatsCount === 1
						? '1 chat attend une famille'
						: 'Nos chats à l’adoption',
			icon: Cat
		},
		{
			href: `/${PUBLIC_PAGES.adoptionForm.path}`,
			label: PUBLIC_PAGES.adoptionForm.label,
			description: 'Pour un chat précis ou en général',
			icon: FileText
		}
	]);
	const SUPPORT_LINKS: NavLink[] = [
		{
			href: `/${PUBLIC_PAGES.donate.path}`,
			label: PUBLIC_PAGES.donate.label,
			description: 'HelloAsso ou Teaming',
			icon: HeartHandshake
		},
		{
			href: '/don#materiel',
			label: 'Don de matériel',
			description: 'Croquettes, litière, couvertures…',
			icon: Package
		},
		{
			href: '/don#safti',
			label: 'Projet immobilier',
			description: 'Avec SAFTI, au moins 835 € pour les chats',
			icon: House,
			iconClass: 'text-orange-500'
		}
	];
	const ASSOCIATION_LINKS: NavLink[] = [
		{
			href: `/${PUBLIC_PAGES.info.path}`,
			label: PUBLIC_PAGES.info.label,
			description: 'Qui sommes-nous ?',
			icon: Info
		},
		{
			href: `/${PUBLIC_PAGES.news.path}`,
			label: PUBLIC_PAGES.news.label,
			description: 'Les dernières nouvelles',
			icon: Newspaper
		},
		{
			href: `/${PUBLIC_PAGES.advice.path}`,
			label: PUBLIC_PAGES.advice.label,
			description: 'Bien vivre avec son chat',
			icon: BookOpen
		},
		{
			href: SHOP.href,
			label: SHOP.label,
			// Guillemets français avec espaces insécables : le nom ne se coupe pas en fin de ligne
			description: 'Boutique « CreaPourToi », au profit de l’association',
			icon: ShoppingBag,
			external: true
		}
	];

	// MOBILE : une barre d'onglets en bas, sous le pouce (comme une appli).
	// Au centre, « Nous soutenir » en médaille surélevée. « Plus » ouvre le reste.
	const isTabActive = (href: string) => isIn(href);
	const MOBILE_TABS = [
		{ href: '/adoptions/chat', match: '/adoptions', label: 'Adopter', icon: Cat },
		{ href: '/agir', match: '/agir', label: 'SOS', icon: Siren }
	];
	const MOBILE_TABS_END = [
		{ href: '/association/news', match: '/association/news', label: 'News', icon: Newspaper }
	];
	// « Plus » : tout le site, rangé par rubrique (les mêmes liens que les sous-menus ordinateur),
	// et tout en bas le chat qui dort pour se connecter
	const AGIR_LINKS: NavLink[] = [
		{
			href: '/agir',
			label: 'Agir',
			description: 'SOS, famille d’accueil, bénévolat',
			icon: Mail
		}
	];
	const moreSections = $derived([
		{ title: 'Adoptions', links: adoptionLinks },
		{ title: 'Nous soutenir', links: SUPPORT_LINKS },
		{ title: 'Association', links: ASSOCIATION_LINKS },
		{ title: 'Agir', links: AGIR_LINKS }
	]);
	// « Plus » est surligné quand on est sur une de ses pages
	const moreActive = $derived(
		!MOBILE_TABS.some((t) => isIn(t.match)) &&
			!isIn('/association/news') &&
			!isIn('/don') &&
			path !== '/'
	);

	const triggerClass = (active: boolean) =>
		`h-10 rounded-full px-4 text-lg font-medium ${active ? 'text-primary-text' : ''}`;

	// ===== LE CHEMIN D'EMPREINTES (ordinateur) =====
	let bar = $state<HTMLElement>();
	let barWidth = $state(0);
	// Où est posée l'empreinte rose (en px depuis la gauche de la barre) ; null = nulle part
	let pawX = $state<number | null>(null);

	// Une empreinte tous les 44 px, en zigzag, du bord gauche jusqu'à la maison (la marche
	// passe derrière le logo, qui la cache, puis reprend de l'autre côté : un seul chemin)
	const PAW_GAP = 44;
	/** La place que prend la maison, à droite : le chemin s'arrête juste avant sa porte */
	const HOUSE_SPACE = 95;
	const trail = $derived(
		Array.from({ length: Math.floor(barWidth / PAW_GAP) }, (_, i) => ({
			x: 22 + i * PAW_GAP,
			up: i % 2 === 0
		})).filter((paw) => paw.x < barWidth - HOUSE_SPACE)
	);

	// LA MARCHE : les empreintes s'allument une à une, de gauche à droite, jusqu'à la maison,
	// puis le chat repart. 3 tours à l'arrivée sur la page, puis repos (une animation qui ne
	// s'arrête jamais distrait : WCAG 2.2.2) ; elle repart quand la souris entre dans la barre.
	const PAW_STEP = 0.22; // secondes entre deux empreintes
	const PAW_REST = 1.6; // la pause, une fois arrivé à la maison
	const WALK_TURNS = 3;
	const walkDuration = $derived(trail.length * PAW_STEP + PAW_REST);
	let walkRun = $state(0);

	/** Le milieu d'un lien du menu, en px depuis la gauche de la barre */
	function centerOf(element: Element): number | null {
		if (!bar) return null;
		const box = element.getBoundingClientRect();
		return box.left + box.width / 2 - bar.getBoundingClientRect().left;
	}

	// Sans survol : l'empreinte revient sous la rubrique en cours (ou disparaît)
	function pawToCurrent() {
		const current = bar?.querySelector('[data-paw][data-current]');
		pawX = current ? centerOf(current) : null;
	}

	// Survol ou focus clavier d'un lien : l'empreinte s'y pose
	function pawToTarget(event: Event) {
		const link = (event.target as Element | null)?.closest('[data-paw]');
		if (link) pawX = centerOf(link);
	}

	// À chaque page (et quand la barre change de taille), l'empreinte retrouve sa rubrique
	$effect(() => {
		void path;
		void barWidth;
		void scrolled;
		tick().then(pawToCurrent);
	});
</script>

<svelte:window bind:scrollY />

{#snippet dropdownItem(link: NavLink)}
	<li>
		<NavigationMenu.Link
			href={link.href}
			active={isCurrent(link.href)}
			target={link.external ? '_blank' : undefined}
			rel={link.external ? 'noopener noreferrer' : undefined}
			class="flex flex-row items-start gap-3 rounded-lg px-3 py-2.5"
		>
			<link.icon class="mt-0.5 size-5 shrink-0 {link.iconClass ?? 'text-primary'}" />
			<span class="flex flex-col gap-0.5">
				<span class="flex items-center gap-1 text-base">
					{link.label}
					{#if link.external}<ExternalLink class="size-3.5 text-muted-foreground" />{/if}
				</span>
				<span class="text-xs font-normal text-muted-foreground">{link.description}</span>
			</span>
		</NavigationMenu.Link>
	</li>
{/snippet}

<!-- Clavier : on peut sauter directement au contenu (invisible sauf au focus) -->
<a
	href="#contenu"
	class="sr-only rounded-md bg-background px-4 py-2 font-medium shadow-md focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-60"
>
	Aller au contenu
</a>

<!-- La barre flotte : elle ne touche pas les bords, ses extrémités sont arrondies -->
<header class="sticky top-0 z-50 w-full px-3 pt-2 md:px-6 md:pt-3">
	<!-- ================= LA BARRE (ordinateur) ================= -->
	<!-- Le survol ne fait que déplacer l'empreinte décorative : les liens du menu gardent
	     leur propre clavier (le focus la déplace aussi, avec onfocusin) -->
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div
		bind:this={bar}
		bind:clientWidth={barWidth}
		onpointerover={pawToTarget}
		onpointerenter={() => walkRun++}
		onfocusin={pawToTarget}
		onpointerleave={pawToCurrent}
		onfocusout={pawToCurrent}
		class="relative hidden rounded-full border border-accent/40 bg-accent/70 shadow-md backdrop-blur-lg transition-[height] duration-300 md:block {scrolled
			? 'h-12'
			: 'h-16'}"
	>
		<!-- Le chemin : des empreintes de la rue (gauche) à la maison (droite), qui s'allument
		     une à une comme des pas. Décor seulement : rien à lire ni à cliquer -->
		<div
			aria-hidden="true"
			class="pointer-events-none absolute inset-0 overflow-hidden rounded-full"
		>
			<!-- {#key} : changer walkRun relance la marche depuis le début -->
			{#key walkRun}
				{#each trail as paw, index (paw.x)}
					<span
						class="paw-step absolute block text-primary-soft {paw.up
							? 'top-[10%]'
							: 'bottom-[10%]'}"
						style="left: {paw.x -
							10}px; animation-duration: {walkDuration}s; animation-delay: {index *
							PAW_STEP}s; animation-iteration-count: {WALK_TURNS};"
					>
						<PawPrint class="size-5 rotate-90" />
					</span>
				{/each}
			{/key}
		</div>

		<!-- L'empreinte rose : sous la rubrique en cours, et sous le lien survolé -->
		{#if pawX !== null}
			<span
				aria-hidden="true"
				class="pointer-events-none absolute bottom-0.5 z-10 block text-primary-soft transition-[left] duration-300 ease-out motion-reduce:transition-none"
				style="left: {pawX - 7}px"
			>
				<PawPrint class="size-3.5" />
			</span>
		{/if}

		<!-- Trois colonnes : le logo est TOUJOURS au centre exact, entre les deux moitiés du menu -->
		<div class="grid h-full grid-cols-[1fr_auto_1fr] items-center">
			<NavigationMenu.Root
				viewport={false}
				class="justify-self-end"
				aria-label="Menu : adoptions et dons"
			>
				<NavigationMenu.List class="flex items-center gap-2">
					<NavigationMenu.Item>
						<NavigationMenu.Trigger
							data-paw
							data-current={isIn('/adoptions') || undefined}
							class={triggerClass(isIn('/adoptions'))}
						>
							Adoptions
						</NavigationMenu.Trigger>
						<NavigationMenu.Content class="shadow-md">
							<ul class="grid w-80 gap-1 p-1">
								{#each adoptionLinks as link (link.href)}{@render dropdownItem(link)}{/each}
							</ul>
						</NavigationMenu.Content>
					</NavigationMenu.Item>

					<!-- « Nous soutenir » : le bouton plein, toujours visible -->
					<NavigationMenu.Item>
						<NavigationMenu.Trigger
							data-paw
							data-current={isIn('/don') || undefined}
							class="h-10 rounded-full bg-primary px-4 text-base font-medium text-primary-foreground shadow-sm hover:bg-primary-hover hover:text-primary-foreground focus:bg-primary-hover focus:text-primary-foreground data-open:bg-primary-hover data-open:hover:bg-primary-hover data-open:focus:bg-primary-hover data-popup-open:bg-primary-hover data-popup-open:hover:bg-primary-hover"
						>
							<Heart class="mr-1.5 size-4" />
							Nous soutenir
						</NavigationMenu.Trigger>
						<NavigationMenu.Content class="shadow-md">
							<ul class="grid w-80 gap-1 p-1">
								{#each SUPPORT_LINKS as link (link.href)}{@render dropdownItem(link)}{/each}
							</ul>
						</NavigationMenu.Content>
					</NavigationMenu.Item>
				</NavigationMenu.List>
			</NavigationMenu.Root>

			<!-- LE LOGO : posé au centre, il déborde sous la barre ; en défilant, il rentre dedans -->
			<div class="relative mx-6 h-full w-24">
				<a
					href={resolve('')}
					aria-label="Accueil"
					aria-current={path === '/' ? 'page' : undefined}
					class="group absolute left-1/2 z-10 flex -translate-x-1/2 flex-col items-center transition-all duration-300 {scrolled
						? 'top-1'
						: 'top-[calc(100%-2.25rem)]'}"
				>
					<span
						class="rounded-full bg-background p-1 shadow-md ring-3 ring-primary/70 transition-all duration-300 group-hover:ring-primary {scrolled
							? 'size-10'
							: 'size-16 group-hover:rotate-6'}"
					>
						<img src="/img/logo.webp" alt="" class="size-full rounded-full object-contain" />
					</span>
				</a>
			</div>

			<NavigationMenu.Root
				viewport={false}
				class="justify-self-start"
				aria-label="Menu : association et agir"
			>
				<NavigationMenu.List class="flex items-center gap-2">
					<NavigationMenu.Item>
						<NavigationMenu.Trigger
							data-paw
							data-current={isIn('/association') || undefined}
							class={triggerClass(isIn('/association'))}
						>
							Association
						</NavigationMenu.Trigger>
						<NavigationMenu.Content class="shadow-md">
							<ul class="grid w-80 gap-1 p-1">
								{#each ASSOCIATION_LINKS as link (link.href)}{@render dropdownItem(link)}{/each}
							</ul>
						</NavigationMenu.Content>
					</NavigationMenu.Item>

					<NavigationMenu.Item>
						<NavigationMenu.Link
							href="/agir"
							active={isIn('/agir')}
							data-paw
							data-current={isIn('/agir') || undefined}
							class="font-base h-10 justify-center rounded-full px-4 text-lg {isIn('/agir')
								? 'text-primary-text'
								: ''}"
						>
							Agir
						</NavigationMenu.Link>
					</NavigationMenu.Item>
				</NavigationMenu.List>
			</NavigationMenu.Root>
		</div>

		<!-- Au bout du chemin, la maison : le chat y dort, c'est la connexion
		     (cachée, mais il se réveille un peu au survol).
		     Connectée : c'est un lien vers l'outil, et une pastille rose le signale. -->
		<svelte:element
			this={loggedIn ? 'a' : 'button'}
			href={loggedIn ? resolve('dashboard') : undefined}
			type={loggedIn ? undefined : 'button'}
			role={loggedIn ? undefined : 'button'}
			onclick={loggedIn ? undefined : () => (loginOpen = true)}
			aria-label={catHouse.label}
			title={catHouse.title}
			class="group absolute right-5 bottom-1 transition-transform duration-300 hover:scale-105 focus-visible:scale-105"
		>
			<svg
				viewBox="0 0 60 50"
				aria-hidden="true"
				class="w-auto text-primary-soft transition-all duration-300 {scrolled ? 'h-10' : 'h-14'}"
			>
				<path
					d="M3 22 L30 3 L57 22 V48 H3 Z"
					class="fill-background/80"
					stroke="currentColor"
					stroke-width="2.5"
					stroke-linejoin="round"
				/>
			</svg>
			<img
				src="/img/cat-sleeping.webp"
				alt=""
				class="absolute bottom-1 left-1/2 w-[78%] -translate-x-1/2 transition-transform duration-300 group-hover:-rotate-6"
			/>
			{#if loggedIn}
				<span
					aria-hidden="true"
					class="absolute top-1 right-0 size-3 rounded-full bg-primary ring-2 ring-background"
				></span>
			{/if}
		</svelte:element>
	</div>

	<!-- ================= MOBILE : en haut, le logo, le nom et le petit chemin ================= -->
	<div
		class="flex h-14 items-center gap-2 rounded-full border border-accent/40 bg-accent/70 px-2 shadow-md backdrop-blur-lg md:hidden"
	>
		<a
			href={resolve('')}
			aria-label="Accueil"
			aria-current={path === '/' ? 'page' : undefined}
			class="flex flex-1 items-center justify-center gap-2"
		>
			<span class="block size-9 shrink-0 rounded-full bg-background p-0.5 ring-2 ring-primary/70">
				<img src="/img/logo.webp" alt="" class="size-full rounded-full object-contain" />
			</span>
			<span class="truncate font-semibold">Pattounes du Cœur</span>
			<!-- Le chemin, en petit : trois empreintes vers la maison -->
			<span aria-hidden="true" class="flex shrink-0 items-center gap-1">
				<PawPrint class="size-2.5 -translate-y-1 rotate-90 text-foreground/20" />
				<PawPrint class="size-2.5 translate-y-1 rotate-90 text-primary-soft/40" />
				<PawPrint class="size-2.5 -translate-y-1 rotate-90 text-primary-soft/70" />
				<svg viewBox="0 0 60 50" class="ml-0.5 h-5 w-auto text-primary-soft">
					<path
						d="M3 22 L30 3 L57 22 V48 H3 Z"
						class="fill-background/80"
						stroke="currentColor"
						stroke-width="4"
						stroke-linejoin="round"
					/>
				</svg>
			</span>
		</a>
	</div>
</header>

<!-- ================= MOBILE : la barre d'onglets, en bas ================= -->
<!-- eslint-disable svelte/no-navigation-without-resolve -- liens tirés des listes ci-dessus (dont la boutique, externe) -->
<nav
	aria-label="Navigation principale"
	class="fixed inset-x-2 bottom-[max(0.5rem,env(safe-area-inset-bottom))] z-50 md:hidden"
>
	<ul
		class="grid h-16 grid-cols-5 items-center rounded-full border border-accent/40 bg-accent/80 px-1 shadow-lg backdrop-blur-lg"
	>
		{#snippet tab(item: {
			href: string;
			match: string;
			label: string;
			icon: Component<{ class?: string }>;
		})}
			<li>
				<a
					href={item.href}
					aria-current={isTabActive(item.match) ? 'page' : undefined}
					class="flex h-14 flex-col items-center justify-center gap-0.5 rounded-full text-[11px] font-medium transition-colors {isTabActive(
						item.match
					)
						? 'text-primary-text'
						: 'text-foreground/70'}"
				>
					<item.icon class="size-5" />
					{item.label}
					<!-- L'onglet en cours : marqué par l'empreinte, comme sur ordinateur -->
					<PawPrint
						class="size-2.5 {isTabActive(item.match) ? 'text-primary-soft' : 'text-transparent'}"
					/>
				</a>
			</li>
		{/snippet}

		{#each MOBILE_TABS as item (item.href)}{@render tab(item)}{/each}

		<!-- « Nous soutenir » : la médaille, surélevée au centre -->
		<li class="flex justify-center">
			<a
				href={resolve('don')}
				aria-current={isIn('/don') ? 'page' : undefined}
				class="-mt-8 flex flex-col items-center gap-0.5 text-[11px] font-semibold text-primary-text"
			>
				<span
					class="flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md ring-4 ring-background/80"
				>
					<Heart class="size-6" />
				</span>
				Soutenir
				<PawPrint class="size-2.5 {isIn('/don') ? 'text-primary-soft' : 'text-transparent'}" />
			</a>
		</li>

		{#each MOBILE_TABS_END as item (item.href)}{@render tab(item)}{/each}

		<!-- « Plus » : le reste du site -->
		<li>
			<Sheet.Root bind:open={mobileMenuOpen}>
				<Sheet.Trigger
					class="flex h-14 w-full flex-col items-center justify-center gap-0.5 rounded-full text-[11px] font-medium {moreActive
						? 'text-primary-text'
						: 'text-foreground/70'}"
				>
					<Menu class="size-5" />
					Plus
					<PawPrint class="size-2.5 {moreActive ? 'text-primary-soft' : 'text-transparent'}" />
				</Sheet.Trigger>

				<Sheet.Content
					side="bottom"
					class="max-h-[85dvh] gap-0 overflow-y-auto rounded-t-3xl border-0 p-0"
				>
					<Sheet.Title class="flex items-center gap-3 px-5 pt-5 pb-1">
						<img src="/img/logo.webp" alt="" class="size-10" />
						<span class="flex flex-col">
							<span class="font-semibold">Pattounes du Cœur</span>
							<span class="text-xs font-normal text-muted-foreground">Association Montpellier</span>
						</span>
					</Sheet.Title>

					<div class="flex flex-col gap-5 p-5 pb-8">
						{#each moreSections as section (section.title)}
							<section aria-labelledby="more-{section.title}">
								<h3
									id="more-{section.title}"
									class="mb-1 px-3 text-xs font-semibold tracking-wider text-muted-foreground uppercase"
								>
									{section.title}
								</h3>
								<ul class="flex flex-col">
									{#each section.links as link (link.href + link.label)}
										<li>
											<a
												href={link.href}
												onclick={() => (mobileMenuOpen = false)}
												target={link.external ? '_blank' : undefined}
												rel={link.external ? 'noopener noreferrer' : undefined}
												aria-current={isCurrent(link.href) ? 'page' : undefined}
												class="flex min-h-12 items-center gap-3 rounded-xl px-3 py-1.5 transition-colors hover:bg-accent {isCurrent(
													link.href
												)
													? 'bg-primary/10 text-primary-text'
													: ''}"
											>
												<link.icon class="size-5 shrink-0 {link.iconClass ?? 'text-primary'}" />
												<span class="flex min-w-0 flex-col">
													<span class="flex items-center gap-1 text-sm font-medium">
														{link.label}
														{#if link.external}<ExternalLink
																class="size-3.5 text-muted-foreground"
															/>{/if}
													</span>
													<span class="truncate text-xs text-muted-foreground">
														{link.description}
													</span>
												</span>
											</a>
										</li>
									{/each}
								</ul>
							</section>
						{/each}

						<!-- Tout en bas : le chat qui dort, pour se connecter
						     (connectée : un lien vers l'outil, avec la pastille rose) -->
						<svelte:element
							this={loggedIn ? 'a' : 'button'}
							href={loggedIn ? resolve('dashboard') : undefined}
							type={loggedIn ? undefined : 'button'}
							role={loggedIn ? undefined : 'button'}
							aria-label={catHouse.label}
							onclick={loggedIn
								? undefined
								: () => {
										mobileMenuOpen = false;
										loginOpen = true;
									}}
							class="flex items-center justify-center gap-3 rounded-2xl border border-dashed border-accent p-3 text-sm text-muted-foreground transition-colors hover:bg-accent/50"
						>
							<span class="relative">
								<img src="/img/cat-sleeping.webp" alt="" class="h-10 w-auto" />
								{#if loggedIn}
									<span
										aria-hidden="true"
										class="absolute -top-0.5 -right-1 size-3 rounded-full bg-primary ring-2 ring-background"
									></span>
								{/if}
							</span>
						</svelte:element>
					</div>
				</Sheet.Content>
			</Sheet.Root>
		</li>
	</ul>
</nav>
<!-- eslint-enable svelte/no-navigation-without-resolve -->

<!-- La connexion : la même fenêtre sur ordinateur et sur mobile -->
<Sheet.Root bind:open={loginOpen}>
	<Sheet.Content side="right" class="w-80 sm:w-96">
		<Sheet.Header>
			<Sheet.Title>Espace bénévole</Sheet.Title>
			<!-- Dire à qui sert cette fenêtre : un visiteur qui clique par curiosité sait qu'il n'a rien à y faire -->
			<Sheet.Description>Réservé aux bénévoles des Pattounes du Cœur.</Sheet.Description>
		</Sheet.Header>
		<div class="mt-2 px-4">
			<LoginForm onForgotPassword={() => (loginOpen = false)} buttonClass="h-12 w-full text-lg" />
		</div>
		<Separator class="mt-6" />
		<p class="px-4 pt-4 text-sm text-muted-foreground">
			Pas encore bénévole ?
			<a
				href="{resolve('agir')}?formulaire=benevole"
				onclick={() => (loginOpen = false)}
				class="font-medium text-primary underline-offset-4 hover:underline"
			>
				Proposer mon aide
			</a>
		</p>
	</Sheet.Content>
</Sheet.Root>

<style>
	/* Un pas : l'empreinte s'allume en rose, puis s'efface doucement ; au repos, à peine visible */
	.paw-step {
		opacity: 0.2;
		animation-name: paw-step;
		animation-timing-function: ease-out;
		animation-fill-mode: both;
	}
	@keyframes paw-step {
		0% {
			opacity: 0.2;
		}
		4% {
			opacity: 0.85;
			transform: scale(1.15);
		}
		22% {
			opacity: 0.2;
			transform: scale(1);
		}
		100% {
			opacity: 0.2;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.paw-step {
			animation: none;
		}
	}
</style>
