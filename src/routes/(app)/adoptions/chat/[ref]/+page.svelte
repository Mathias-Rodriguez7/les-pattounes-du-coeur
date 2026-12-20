<script lang="ts">
	import { PAGE_INNER, PAGE_OUTER } from '#lib/constants/layout.ts';
	import Seo from '#lib/components/seo/Seo.svelte';
	import SexIcon from '#lib/components/cats/SexIcon.svelte';
	import CatGallery from '#lib/components/cats/CatGallery.svelte';
	import CatFacts from '#lib/components/cats/CatFacts.svelte';
	import CatDescription from '#lib/components/cats/CatDescription.svelte';
	import AdoptionSteps from '#lib/components/adoptions/AdoptionSteps.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { toast } from 'svelte-sonner';
	import { publicMediaUrl } from '#lib/media/urls.ts';
	import { truncate } from '#lib/utils/string.ts';
	import { formatAge } from '#lib/utils/age.ts';
	import { getLabel, sexLabel } from '#lib/utils/catHelpers.ts';
	import { catParam } from '#lib/cats/catParam.ts';
	import { fade, fly } from '#lib/utils/motion.ts';
	import { ArrowLeft, Heart, Share2 } from '@lucide/svelte';
	import type { PageData } from './$types';

	// La page d'un chat à l'adoption : les mêmes blocs que la fenêtre de la liste (galerie,
	// profil, compatibilités, santé, description), sur toute la largeur
	let { data }: { data: PageData } = $props();

	const cat = $derived(data.cat);
	const name = $derived(cat.name ?? 'Ce chat');
	const requestHref = $derived(resolve(`adoptions/chat/${catParam(cat)}/demande`));

	// L'aperçu du lien partagé : sa photo principale
	const photo = $derived(cat.media.find((media) => media.file.type === 'IMAGE'));
	const description = $derived(
		truncate(
			cat.description?.trim() || `${name} attend une famille à Montpellier et alentours.`,
			160
		)
	);

	// Sur téléphone : le menu de partage du téléphone (WhatsApp, Messenger…) ;
	// sinon le lien est copié
	async function share() {
		const url = new URL(page.url.pathname, page.url.origin).href;
		if (navigator.share) {
			try {
				await navigator.share({ title: `${name}, à l’adoption`, url });
			} catch {
				// Partage annulé : rien à dire
			}
			return;
		}
		try {
			await navigator.clipboard.writeText(url);
			toast.success('Lien copié');
		} catch {
			toast.error('Copie impossible : copiez l’adresse dans la barre du navigateur');
		}
	}
</script>

<Seo
	title={`${name}, à l’adoption – Les Pattounes du Cœur`}
	{description}
	image={photo ? publicMediaUrl(photo.file.storageKey) : undefined}
	imageAlt={`Photo de ${name}`}
/>

<!-- Le bouton de demande, ou l'encadré « réservé » : à droite sur ordinateur, collé en bas sur téléphone -->
{#snippet action()}
	{#if cat.reservedAt}
		<p class="flex items-center gap-2 rounded-xl bg-primary/10 px-3 py-2 text-sm text-primary-text">
			<Heart class="size-4 shrink-0" aria-hidden="true" />
			{name} est réservé : une famille est en cours d’adoption.
		</p>
	{:else}
		<div class="flex flex-col gap-1.5">
			<Button href={requestHref} size="lg" class="w-full md:w-fit">Offrir un foyer</Button>
			<p class="text-xs text-muted-foreground">
				Un formulaire en ligne, puis une bénévole vous recontacte.
			</p>
		</div>
	{/if}
{/snippet}

<div in:fade={{ duration: 200 }} class={PAGE_OUTER}>
	<div in:fly={{ y: 20, duration: 300 }} class={`${PAGE_INNER} flex flex-col gap-6`}>
		<a
			href={resolve('adoptions/chat')}
			class="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
		>
			<ArrowLeft class="size-4" aria-hidden="true" />
			Tous les chats à adopter
		</a>

		<div class="grid gap-6 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
			<CatGallery {cat} heightClass="h-72 md:h-96" />

			<div class="flex flex-col gap-4">
				<div>
					<h1 class="text-3xl font-bold">{name}</h1>
					<p class="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
						<SexIcon sex={cat.sex} class="size-5" />
						{#if cat.sex !== 'UNKNOWN'}<span>{getLabel(sexLabel, cat.sex)}</span><span
								aria-hidden="true">·</span
							>{/if}
						<span>{formatAge(cat.birthDate)}</span>
						{#if cat.catNumber}<span aria-hidden="true">·</span><span>n° {cat.catNumber}</span>{/if}
					</p>
				</div>

				<!-- La description complète, à côté de la photo -->
				<CatDescription description={cat.description} />

				<div class="hidden md:mt-auto md:block">
					{@render action()}
				</div>

				<Button variant="ghost" size="sm" class="w-fit" onclick={share}>
					<Share2 class="size-4" aria-hidden="true" />
					Partager sa page
				</Button>
			</div>
		</div>

		<CatFacts {cat} columnsClass="grid-cols-1 sm:grid-cols-3" withDescription={false} />

		<AdoptionSteps open />

		<!-- Téléphone : le bouton reste visible en bas, juste au-dessus de la barre d'onglets -->
		<div
			class="sticky bottom-[calc(max(0.5rem,env(safe-area-inset-bottom))+4.5rem)] z-40 -mx-4 border-t bg-background/95 px-4 py-3 backdrop-blur md:hidden"
		>
			{@render action()}
		</div>
	</div>
</div>
