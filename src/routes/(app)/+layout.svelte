<script lang="ts">
	import Navbar from '#lib/components/layout/Navbar.svelte';
	import Sidebar from '#lib/components/layout/Sidebar.svelte';
	import DashboardMobileNav from '#lib/components/layout/DashboardMobileNav.svelte';
	import Footer from '#lib/components/layout/Footer.svelte';
	import NavigationProgress from '#lib/components/feedback/NavigationProgress.svelte';
	import { Toaster } from 'svelte-sonner';
	import { desktop } from '#lib/utils/media.svelte.ts';
	import { afterNavigate, beforeNavigate } from '$app/navigation';
	import {
		analyticsEnabled,
		onUmamiLoaded,
		trackPageview,
		umamiScript
	} from '#lib/analytics/umami.ts';
	import { page } from '$app/state';
	import { onMount } from 'svelte';
	import {
		startFormGuard,
		hasDirtyForms,
		clearDirtyForms,
		LEAVE_MESSAGE
	} from '#lib/forms/formGuard.ts';
	import '../../app.css';

	const { data, children } = $props();

	// Les pastilles « à faire » de la sidebar (calculées par le layout serveur)
	const badges = $derived({
		// Ses adoptions à finaliser, et les chats à publier (admin, communication)
		'dashboard/chat': data.dueAdoptionsCount + data.catsToPublishCount,
		'dashboard/sos': data.newSosCount,
		'dashboard/forms': data.formsToHandleCount
	} as const);

	// Quelle barre afficher ? Elle dépend de la PAGE, pas de qui la regarde :
	// - l'outil de gestion (/dashboard…) : la sidebar ;
	// - le site public : la navbar et le footer, même pour une bénévole connectée.
	// route.id : le chemin du fichier de la route ('/(app)/dashboard/chat'), sans les paramètres
	const inDashboard = $derived(page.route.id?.startsWith('/(app)/dashboard') ?? false);

	// Pages privées (outil, connexion, liens personnels) : hors des moteurs de recherche
	const PRIVATE_ROUTES = [
		'/(app)/login',
		'/(app)/forgot-password',
		'/(app)/reset-password',
		'/(app)/inscription/[token]'
	];
	const privatePage = $derived(inDashboard || PRIVATE_ROUTES.includes(page.route.id ?? ''));

	// Mesure d'audience : seulement le site public, et pas les bénévoles connectées
	// Un simple changement d'adresse (filtres, panneau ouvert : goto shallow) n'est pas une page vue
	afterNavigate(({ shallow }) => {
		if (shallow) return;
		if (!inDashboard && !data.user) trackPageview();
	});

	// Tous les formulaires : alerte avant de quitter une saisie non enregistrée,
	// et défilement jusqu'au premier champ en erreur après un envoi (lib/forms/formGuard.ts)
	onMount(startFormGuard);
	beforeNavigate((navigation) => {
		// Fermer l'onglet / recharger : c'est le navigateur qui demande (beforeunload)
		// Un changement d'adresse sur place (goto shallow : filtres, ?id=, ?nouveau=) ne quitte pas la page
		if (navigation.type === 'leave' || navigation.shallow || !hasDirtyForms()) return;
		if (confirm(LEAVE_MESSAGE)) clearDirtyForms();
		else navigation.cancel();
	});
</script>

<svelte:head>
	{#if privatePage}<meta name="robots" content="noindex" />{/if}
	{#if analyticsEnabled}
		<!-- Umami : sans cookie ; l'adresse sans ses paramètres (?id=…) -->
		<script
			defer
			src={umamiScript.src}
			data-website-id={umamiScript.websiteId}
			data-auto-track="false"
			data-exclude-search="true"
			onload={onUmamiLoaded}
		></script>
	{/if}
</svelte:head>

<!-- Une fine barre en haut pendant le chargement d'une page -->
<NavigationProgress />

{#if data.user && inDashboard}
	<!-- ================= DASHBOARD ================= -->
	<div class="flex h-dvh overflow-hidden">
		<!-- Sidebar fixe : ordinateur uniquement -->
		<div class="hidden shrink-0 lg:block"><Sidebar user={data.user} {badges} /></div>

		<div class="flex min-w-0 flex-1 flex-col">
			<!-- Téléphone et tablette : pilule en haut, barre d'onglets en bas (comme le site public) -->
			<DashboardMobileNav user={data.user} {badges} />

			<!-- Contenu : la seule zone qui défile -->
			<!-- pb (mobile) : la barre d'onglets en bas ne cache pas la fin de la page -->
			<!-- main : le seul de la page (les pages n'en posent plus) -->
			<main class="flex-1 overflow-y-auto pb-24 lg:pb-0">
				{@render children()}
			</main>
		</div>
	</div>
{:else}
	<!-- ================= PUBLIC ================= -->
	<!-- Le contenu (flex-1) prend toute la place libre : sur une page courte,
	     le footer reste collé en bas de l'écran au lieu de laisser un vide sous lui.
	     dvh : la hauteur réellement visible sur mobile (barres du navigateur comprises) -->
	<!-- pb (mobile) : la barre d'onglets en bas ne cache pas le pied de page -->
	<div class="flex min-h-dvh flex-col pb-24 md:pb-0">
		<!-- loggedIn : le chat endormi mène à l'outil au lieu d'ouvrir la connexion -->
		<Navbar adoptableCatsCount={data.adoptableCatsCount} loggedIn={!!data.user} />

		<!-- id : la cible du lien « Aller au contenu » (clavier) -->
		<!-- main : le seul de la page (les pages n'en posent plus : la review en trouvait deux sur News,
		     aucun sur Connexion) -->
		<main id="contenu" tabindex="-1" class="flex-1 outline-none">
			{@render children()}
		</main>

		<Footer />
	</div>
{/if}

<!-- Téléphone et tablette : messages en haut, pour ne pas passer sous la barre d'onglets
     ni sur le chat Leegloo de l'accueil (en bas) -->
<Toaster position={desktop.current ? 'bottom-right' : 'top-center'} />
