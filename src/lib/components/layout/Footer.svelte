<script lang="ts">
	import { resolve } from '$app/paths';
	import { PUBLIC_PAGES, SHOP } from '#lib/navigation/publicNav.ts';
	import { HELLOASSO_URL, TEAMING_URL } from '#lib/constants/donation.ts';
	import SocialIcon from '#lib/components/icons/SocialIcon.svelte';
	import { Globe } from '@lucide/svelte';

	// Les crédits, en bas du pied de page
	/** Les illustratrices des dessins de chats : leur Instagram ou leur site */
	const ILLUSTRATORS: { name: string; url: string; kind: 'instagram' | 'site' }[] = [
		{ name: 'Nineland', url: 'https://www.instagram.com/nineland_officiel', kind: 'instagram' },
		{ name: 'Leegloo', url: 'https://leegloo.fr/', kind: 'site' },
		{ name: 'milla_paul_art', url: 'https://www.instagram.com/milla_paul_art/', kind: 'instagram' }
	];
	/** Le site du développeur : à remplir quand il existera (le nom deviendra alors un lien) */
	const DEVELOPER: { name: string; url: string | null } = {
		name: 'Mathias Rodriguez',
		url: 'https://mathiasrodriguez.fr/'
	};
</script>

<footer class="w-full border-t border-black/10 bg-accent/70 px-6 py-12 backdrop-blur-lg">
	<section class="mx-auto grid max-w-6xl gap-10 md:grid-cols-2">
		<!-- GAUCHE : LOGO + SOCIALS -->
		<div class="flex flex-col items-center gap-6">
			<!-- LOGO -->
			<div class="flex w-80 items-center gap-3">
				<img src="/img/logo.webp" alt="Les Pattounes du Cœur" class="h-25 w-25 object-contain" />
				<p class="text-sm leading-relaxed text-wrap opacity-70">
					Association pour la protection des animaux abandonnés sur Montpellier et ses alentours.
				</p>
			</div>

			<!-- SOCIALS -->
			<div class="flex flex-col gap-3">
				<h2 class="text-sm font-semibold tracking-wider uppercase">Nous suivre</h2>
				<div class="flex flex-wrap gap-3">
					<!-- eslint-disable svelte/no-navigation-without-resolve -- sites de dons, pas des routes -->
					<a
						href={HELLOASSO_URL}
						target="_blank"
						rel="noopener noreferrer"
						class="transition-opacity hover:opacity-80"
					>
						<img
							src="/img/helloasso.webp"
							width="240"
							height="242"
							alt="Faire un don sur HelloAsso"
							class="h-14 w-auto object-contain"
						/>
					</a>
					<a
						href={TEAMING_URL}
						target="_blank"
						rel="noopener noreferrer"
						class="transition-opacity hover:opacity-80"
					>
						<img
							src="/img/teaming.webp"
							width="240"
							height="242"
							alt="Don mensuel sur Teaming"
							class="h-14 w-auto object-contain"
						/>
					</a>
					<!-- eslint-enable svelte/no-navigation-without-resolve -->
					<a
						href="https://www.youtube.com/@lespattounesducoeur"
						target="_blank"
						rel="noopener noreferrer"
						aria-label="YouTube des Pattounes du Cœur"
						class="flex size-14 items-center justify-center rounded-full text-white shadow-sm transition-opacity hover:opacity-80"
						style="background: #FF0000"
					>
						<SocialIcon network="youtube" class="size-7" />
					</a>
					<a
						href="https://www.instagram.com/les_pattounes_du_coeur"
						target="_blank"
						rel="noopener noreferrer"
						aria-label="Instagram des Pattounes du Cœur"
						class="flex size-14 items-center justify-center rounded-full text-white shadow-sm transition-opacity hover:opacity-80"
						style="background: #FF0069"
					>
						<SocialIcon network="instagram" class="size-7" />
					</a>
					<a
						href="https://www.facebook.com/lespattounesducoeur"
						target="_blank"
						rel="noopener noreferrer"
						aria-label="Facebook des Pattounes du Cœur"
						class="flex size-14 items-center justify-center rounded-full text-white shadow-sm transition-opacity hover:opacity-80"
						style="background: #0866FF"
					>
						<SocialIcon network="facebook" class="size-7" />
					</a>
					<a
						href="https://www.tiktok.com/@les.pattounes.du.coeur?_r=1&_t=ZN-97XidE3ShwE"
						target="_blank"
						rel="noopener noreferrer"
						aria-label="TikTok des Pattounes du Cœur"
						class="flex size-14 items-center justify-center rounded-full text-white shadow-sm transition-opacity hover:opacity-80"
						style="background: #000000"
					>
						<SocialIcon network="tiktok" class="size-7" />
					</a>
				</div>
			</div>
		</div>

		<!-- DROITE : NAVS -->
		<div class="grid grid-cols-3 gap-6">
			<!-- NAV 1 : les mêmes noms que le menu (lib/navigation/publicNav.ts) -->
			<nav class="flex flex-col gap-3" aria-labelledby="footer-adoption">
				<h2 id="footer-adoption" class="text-sm font-semibold tracking-wider uppercase">
					Adoption
				</h2>
				<ul class="flex flex-col gap-2 text-sm opacity-70">
					<li>
						<a href={resolve(PUBLIC_PAGES.cats.path)} class="transition-opacity hover:opacity-100"
							>{PUBLIC_PAGES.cats.label}</a
						>
					</li>
					<li>
						<a
							href={resolve(PUBLIC_PAGES.adoptionForm.path)}
							class="transition-opacity hover:opacity-100">{PUBLIC_PAGES.adoptionForm.label}</a
						>
					</li>
				</ul>
			</nav>

			<!-- NAV 2 -->
			<nav class="flex flex-col gap-3" aria-labelledby="footer-association">
				<h2 id="footer-association" class="text-sm font-semibold tracking-wider uppercase">
					Association
				</h2>
				<ul class="flex flex-col gap-2 text-sm opacity-70">
					<li>
						<a href={resolve(PUBLIC_PAGES.info.path)} class="transition-opacity hover:opacity-100"
							>{PUBLIC_PAGES.info.label}</a
						>
					</li>
					<li>
						<a href={resolve(PUBLIC_PAGES.news.path)} class="transition-opacity hover:opacity-100"
							>{PUBLIC_PAGES.news.label}</a
						>
					</li>
					<li>
						<a href={resolve(PUBLIC_PAGES.advice.path)} class="transition-opacity hover:opacity-100"
							>{PUBLIC_PAGES.advice.label}</a
						>
					</li>
					<!-- La boutique : un site externe, pas une route de l'appli -->
					<!-- eslint-disable svelte/no-navigation-without-resolve -->
					<li>
						<a
							href={SHOP.href}
							target="_blank"
							rel="noopener noreferrer"
							class="transition-opacity hover:opacity-100"
							>{SHOP.label}<span class="sr-only"> (nouvel onglet)</span></a
						>
					</li>
					<!-- eslint-enable svelte/no-navigation-without-resolve -->
				</ul>
			</nav>

			<!-- NAV 3 -->
			<nav class="flex flex-col gap-3" aria-labelledby="footer-agir">
				<h2 id="footer-agir" class="text-sm font-semibold tracking-wider uppercase">Agir</h2>
				<ul class="flex flex-col gap-2 text-sm opacity-70">
					<li>
						<a href="{resolve('agir')}?formulaire=sos" class="transition-opacity hover:opacity-100"
							>Signaler un chat</a
						>
					</li>
					<li>
						<a href="{resolve('agir')}?formulaire=fa" class="transition-opacity hover:opacity-100"
							>Devenir famille d’accueil</a
						>
					</li>
					<li>
						<a
							href="{resolve('agir')}?formulaire=benevole"
							class="transition-opacity hover:opacity-100">Devenir bénévole</a
						>
					</li>
					<li>
						<a
							href="{resolve('agir')}?formulaire=partenariat"
							class="transition-opacity hover:opacity-100">Partenariat</a
						>
					</li>
					<li>
						<a href={resolve(PUBLIC_PAGES.donate.path)} class="transition-opacity hover:opacity-100"
							>{PUBLIC_PAGES.donate.label}</a
						>
					</li>
				</ul>
			</nav>
		</div>
	</section>

	<!-- BOTTOM BAR -->
	<div
		class="mx-auto mt-10 flex max-w-6xl flex-col items-center gap-1.5 border-t border-black/10 pt-4 text-center text-xs"
	>
		<p class="opacity-60">© 2026 Les Pattounes du Cœur — Tous droits réservés</p>
		<!-- Pages obligatoires (LCEN, RGPD) : accessibles depuis toutes les pages -->
		<p class="flex flex-wrap items-center justify-center gap-x-3 opacity-70">
			<a href={resolve('mentions-legales')} class="underline-offset-2 hover:underline"
				>Mentions légales</a
			>
			<span aria-hidden="true">·</span>
			<a href={resolve('confidentialite')} class="underline-offset-2 hover:underline"
				>Confidentialité</a
			>
		</p>
		<!-- Les crédits : les illustratrices des dessins de chats, le développeur du site -->
		<p class="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 opacity-70">
			<!-- eslint-disable svelte/no-navigation-without-resolve -- sites externes, pas des routes -->
			<span class="inline-flex items-center gap-1">
				Illustrations :
				{#each ILLUSTRATORS as illustrator, index (illustrator.name)}
					<a
						href={illustrator.url}
						target="_blank"
						rel="noopener noreferrer"
						class="inline-flex items-center gap-1 font-medium underline-offset-2 hover:underline"
					>
						{#if illustrator.kind === 'instagram'}
							<SocialIcon network="instagram" class="size-3.5" />
						{:else}
							<Globe class="size-3.5" aria-hidden="true" />
						{/if}
						{illustrator.name}
						<span class="sr-only">
							({illustrator.kind === 'instagram' ? 'Instagram' : 'site'}, nouvel onglet)
						</span>
					</a>{#if index < ILLUSTRATORS.length - 1}<span class="-ml-1" aria-hidden="true">,</span
						>{/if}
				{/each}
			</span>
			<span aria-hidden="true">·</span>
			<span>
				Site réalisé par
				{#if DEVELOPER.url}
					<a
						href={DEVELOPER.url}
						target="_blank"
						rel="noopener noreferrer"
						class="font-medium underline-offset-2 hover:underline"
					>
						{DEVELOPER.name}<span class="sr-only"> (nouvel onglet)</span>
					</a>
				{:else}
					<span class="font-medium">{DEVELOPER.name}</span>
				{/if}
			</span>
			<!-- eslint-enable svelte/no-navigation-without-resolve -->
		</p>
	</div>
</footer>
