<script lang="ts">
	import { PAGE_INNER, PAGE_OUTER } from '#lib/constants/layout.ts';
	import Seo from '#lib/components/seo/Seo.svelte';
	import * as Card from '#lib/components/ui/card/index.js';
	import { buttonVariants } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { fade, fly } from '#lib/utils/motion.ts';
	import SosStart from '#lib/components/forms/SosStart.svelte';
	import FormThanks from '#lib/components/forms/FormThanks.svelte';
	import FormHost from '#lib/components/forms/FormHost.svelte';
	import HostIntro from '#lib/components/forms/HostIntro.svelte';
	import FormVolunteer from '#lib/components/forms/FormVolunteer.svelte';
	import FormColab from '#lib/components/forms/FormColab.svelte';
	import CountUp from '#lib/components/CountUp.svelte';
	import { Clock, Mail, Package } from '@lucide/svelte';
	import { resolve } from '$app/paths';
	import { CONTACT_EMAIL, SOS_RESPONSE_DELAY } from '#lib/constants/contact.ts';
	import type { PageData } from './$types';
	import { page } from '$app/state';
	import { afterNavigate } from '$app/navigation';

	// 🆕 Typé : chaque formulaire reçoit le bon type de données (avant : `any`)
	let { data }: { data: PageData } = $props();

	// 🆕 Une seule adresse, utilisée pour le lien ET pour le texte affiché

	// Les formulaires sont longs : la fenêtre défile au lieu de dépasser de l'écran
	const dialogClass = 'bg-secondary-foreground max-h-[90dvh] overflow-y-auto sm:max-w-125';
	// Le texte à lire avant le formulaire FA : une fenêtre plus large, plus confortable à lire.
	// Attention : Dialog.Content a sa propre largeur par taille d'écran (sm: ET lg:, voir
	// dialog-content.svelte). Il faut redonner les DEUX : un sm: seul est écrasé par son lg:.
	// Le signalement (pastilles côte à côte, deux colonnes) : plus large. sm: ET lg:, même raison
	const sosDialogClass =
		'bg-secondary-foreground max-h-[90dvh] overflow-y-auto sm:max-w-3xl lg:max-w-2xl';
	const readingDialogClass =
		'bg-secondary-foreground max-h-[90dvh] overflow-y-auto sm:max-w-6xl lg:max-w-6xl transition-[max-width] duration-200';

	// Devenir FA : d'abord le texte à lire, puis le formulaire. À chaque ouverture, on repart du texte
	let hostOpen = $state(false);
	let volunteerOpen = $state(false);
	let sosOpen = $state(false);
	let colabOpen = $state(false);
	// « ?formulaire=fa », « benevole », « sos » ou « partenariat » ouvre directement le bon
	// formulaire : le lien envoyé par l'association, « Signaler un chat » de l'accueil, les liens du
	// pied de page. afterNavigate (et non onMount) : un lien du pied de page cliqué depuis cette
	// page doit aussi ouvrir sa fenêtre. Après l'affichage : ouverte au rendu serveur, elle ne s'affiche pas
	afterNavigate(() => {
		const startWith = page.url.searchParams.get('formulaire');
		if (startWith === 'fa') hostOpen = true;
		if (startWith === 'benevole') volunteerOpen = true;
		if (startWith === 'sos') sosOpen = true;
		if (startWith === 'partenariat') colabOpen = true;
	});
	let hostIntroRead = $state(false);
	$effect(() => {
		if (!hostOpen) hostIntroRead = false;
	});

	// Envoyé : la fenêtre affiche « Et maintenant ? » à la place du formulaire. Refermée, elle
	// repart du formulaire
	let hostDone = $state(false);
	let volunteerDone = $state(false);
	let colabDone = $state(false);
	$effect(() => {
		if (!hostOpen) hostDone = false;
		if (!volunteerOpen) volunteerDone = false;
		if (!colabOpen) colabDone = false;
	});

	// La fenêtre SOS défile : à chaque écran (choix, formulaire, merci), on remonte en haut
	let sosDialogContent = $state<HTMLElement | null>(null);

	// Le texte est long : en passant au formulaire, on remonte en haut de la fenêtre
	let hostDialogContent = $state<HTMLElement | null>(null);
	function startHostForm() {
		hostIntroRead = true;
		hostDialogContent?.scrollTo({ top: 0 });
	}
</script>

<Seo
	title="Agir – Les Pattounes du Cœur"
	description="Signalez un chat en détresse, devenez famille d’accueil, bénévole ou partenaire des Pattounes du Cœur."
/>

<div in:fade={{ duration: 200 }} class={PAGE_OUTER}>
	<!-- Le titre de la page, pour les lecteurs d'écran et les moteurs de recherche -->
	<h1 class="sr-only">Agir pour les chats</h1>
	<div in:fly={{ y: 20, duration: 300 }} class={`${PAGE_INNER} flex flex-col gap-6`}>
		<!-- 🚨 HERO -->
		<Card.Root class="overflow-hidden border-destructive/20">
			<div class="grid gap-6 px-12 lg:grid-cols-2">
				<div class="flex flex-col justify-center">
					<Card.Header class="p-0">
						<Card.Title class="text-2xl font-bold lg:text-3xl">SOS : Aide immédiate</Card.Title>

						<Card.Description class="mt-4 text-base leading-relaxed lg:text-lg">
							Chaque signalement peut sauver la vie d’un chat en détresse.
						</Card.Description>
					</Card.Header>

					<Card.Content class="mt-6 space-y-4 p-0">
						<ul class="space-y-3">
							<li class="flex items-start gap-3">
								<span class="mt-1 text-primary" aria-hidden="true">•</span>
								<span>Chats errants repérés dans les rues</span>
							</li>

							<li class="flex items-start gap-3">
								<span class="mt-1 text-primary" aria-hidden="true">•</span>
								<span>Chats maltraités ou abandonnés</span>
							</li>

							<li class="flex items-start gap-3">
								<span class="mt-1 text-primary" aria-hidden="true">•</span>
								<span>Intervention rapide grâce à vos signalements</span>
							</li>

							<li class="flex items-start gap-3">
								<span class="mt-1 text-primary" aria-hidden="true">•</span>
								<span>Offrez une nouvelle chance à un animal en danger</span>
							</li>
						</ul>

						<div class="pt-2 text-sm text-muted-foreground">
							<CountUp target={data.savedThisYear} /> chats sauvés cette année 🐱
						</div>

						<p class="flex items-center gap-2 text-muted-foreground">
							<Clock class="h-4 w-4" aria-hidden="true" />
							Nous vous répondons sous {SOS_RESPONSE_DELAY}
						</p>

						<!-- 🆕 Le lien écrivait à contact@association.fr, alors que le texte affichait une autre adresse -->
						<!-- eslint-disable svelte/no-navigation-without-resolve -- lien mailto, pas une route -->
						<a
							href="mailto:{CONTACT_EMAIL}"
							class="flex items-center gap-2 text-muted-foreground transition-colors hover:text-primary-text"
						>
							<Mail class="h-4 w-4" />
							{CONTACT_EMAIL}
						</a>
						<!-- eslint-enable svelte/no-navigation-without-resolve -->
					</Card.Content>

					<Card.Footer class="mt-8 justify-start p-0">
						<Dialog.Root bind:open={sosOpen}>
							<!-- Le Trigger EST le bouton : pas de <button> dans un <button> -->
							<Dialog.Trigger class={buttonVariants({ size: 'lg' })}>
								Faire un signalement
							</Dialog.Trigger>
							<Dialog.Content class={sosDialogClass} bind:ref={sosDialogContent}>
								<SosStart
									sosForm={data.sosForm}
									lostCatForm={data.lostCatForm}
									onClose={() => (sosOpen = false)}
									onScrollTop={() => sosDialogContent?.scrollTo({ top: 0 })}
								/>
							</Dialog.Content>
						</Dialog.Root>
					</Card.Footer>
				</div>

				<!-- IMAGE -->
				<div class="flex items-center justify-center p-6">
					<img
						src="/img/cats/cats.help.webp"
						alt="Chat secouru"
						class="h-full w-full rounded-2xl object-contain"
					/>
				</div>
			</div>
		</Card.Root>

		<!-- ❤️ GRID -->
		<div class="grid gap-6 lg:grid-cols-2">
			<!-- 🏠 FAMILLE -->
			<Card.Root class="flex flex-col">
				<Card.Header>
					<Card.Title class="text-2xl font-bold lg:text-3xl">Devenir famille d’accueil</Card.Title>
				</Card.Header>

				<Card.Content class="flex-1 space-y-4 leading-relaxed">
					<p>Offrez un foyer temporaire et sécurisé à un chat en détresse.</p>

					<p>Vous l’aidez à reprendre confiance et à se préparer pour une future adoption.</p>

					<p>Un engagement précieux qui change durablement leur vie.</p>
				</Card.Content>

				<Card.Footer class="justify-end">
					<Dialog.Root bind:open={hostOpen}>
						<Dialog.Trigger class={buttonVariants({ size: 'lg' })}>
							Devenir famille d’accueil
						</Dialog.Trigger>
						<Dialog.Content
							class={hostIntroRead ? dialogClass : readingDialogClass}
							bind:ref={hostDialogContent}
						>
							{#if hostDone}
								<FormThanks kind="HOST" onClose={() => (hostOpen = false)} />
							{:else if hostIntroRead}
								<FormHost
									data={data.hostForm}
									known={data.knownHost}
									onSuccess={() => {
										hostDone = true;
										hostDialogContent?.scrollTo({ top: 0 });
									}}
								/>
							{:else}
								<HostIntro onContinue={startHostForm} />
							{/if}
						</Dialog.Content>
					</Dialog.Root>
				</Card.Footer>
			</Card.Root>

			<!-- 🙌 BÉNÉVOLE -->
			<Card.Root class="flex flex-col">
				<Card.Header>
					<Card.Title class="text-2xl font-bold lg:text-3xl">Devenir bénévole</Card.Title>
				</Card.Header>

				<Card.Content class="flex-1 space-y-4 leading-relaxed">
					<p>Participez activement au sauvetage et au bien-être des chats.</p>

					<p>
						Aidez lors des urgences, accompagnez les familles d’accueil et participez aux adoptions.
					</p>

					<p>Chaque action, même petite, a un impact immense.</p>
				</Card.Content>

				<Card.Footer class="justify-end">
					<Dialog.Root bind:open={volunteerOpen}>
						<Dialog.Trigger class={buttonVariants({ size: 'lg' })}>Devenir bénévole</Dialog.Trigger>
						<Dialog.Content class={dialogClass}>
							{#if volunteerDone}
								<FormThanks kind="VOLUNTEER" onClose={() => (volunteerOpen = false)} />
							{:else}
								<FormVolunteer
									data={data.volunteerForm}
									known={data.knownVolunteer}
									onSuccess={() => (volunteerDone = true)}
								/>
							{/if}
						</Dialog.Content>
					</Dialog.Root>
				</Card.Footer>
			</Card.Root>
		</div>

		<!-- 🤝 PARTENAIRES -->
		<Card.Root class="overflow-hidden">
			<div class="grid gap-6 lg:grid-cols-[1.3fr_0.7fr]">
				<!-- TEXTE -->
				<div class="p-8">
					<Card.Header class="p-0">
						<Card.Title class="text-2xl font-bold lg:text-3xl">Collaborer avec nous</Card.Title>

						<Card.Description class="mt-3 text-base leading-relaxed">
							Ensemble, construisons un impact durable pour les chats en détresse.
						</Card.Description>
					</Card.Header>

					<Card.Content class="mt-6 space-y-4 p-0 leading-relaxed">
						<p>
							Entreprises, associations ou acteurs engagés : votre soutien peut sauver des vies.
						</p>

						<p>
							Dons, mécénat, logistique ou actions communes — chaque collaboration aide nos
							bénévoles et familles d’accueil.
						</p>

						<p>Faisons évoluer ensemble la protection animale.</p>
						<!-- Le don de matériel est sur « Nous soutenir » : on y renvoie d'ici aussi -->
						<p class="flex items-center gap-2 text-sm text-muted-foreground">
							<Package class="size-4 shrink-0" aria-hidden="true" />
							<span>
								Vous avez du matériel à donner (croquettes, litière, couvertures…) ?
								<a href="{resolve('don')}#materiel" class="font-medium text-primary-text underline">
									Proposer un don de matériel
								</a>
							</span>
						</p>
					</Card.Content>

					<Card.Footer class="mt-8 justify-start p-0">
						<Dialog.Root bind:open={colabOpen}>
							<Dialog.Trigger class={buttonVariants({ size: 'lg' })}>Nous contacter</Dialog.Trigger>
							<Dialog.Content class={dialogClass}>
								{#if colabDone}
									<FormThanks kind="COLAB" onClose={() => (colabOpen = false)} />
								{:else}
									<FormColab data={data.colabForm} onSuccess={() => (colabDone = true)} />
								{/if}
							</Dialog.Content>
						</Dialog.Root>
					</Card.Footer>
				</div>

				<!-- IMAGE -->
				<div class="flex items-center justify-center p-6">
					<img
						src="/img/logo.webp"
						alt="Logo des Pattounes du Cœur"
						class="h-full max-h-70 w-full object-contain"
					/>
				</div>
			</div>
		</Card.Root>
	</div>
</div>
