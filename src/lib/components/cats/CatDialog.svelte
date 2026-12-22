<script lang="ts">
	import * as Dialog from '#lib/components/ui/dialog/index.ts';
	import { Button } from '#lib/components/ui/button/index.js';
	import SexIcon from '#lib/components/cats/SexIcon.svelte';
	import CatGallery from '#lib/components/cats/CatGallery.svelte';
	import CatFacts from '#lib/components/cats/CatFacts.svelte';
	import type { CatPublic } from '#lib/types/cat.ts';
	import { getAgeBadge } from '#lib/utils/age.ts';
	import { catParam } from '#lib/cats/catParam.ts';
	import { resolve } from '$app/paths';
	import { ArrowRight, Heart } from '@lucide/svelte';

	let { selectedCat }: { selectedCat: CatPublic | null } = $props();
</script>

<!-- sm: ET lg: (dialog-content.svelte redonne une largeur à chacun) : assez large pour que la
     santé (« À faire par l'adoptant à 6 mois ») tienne sur une ligne -->
<Dialog.Content
	size="lg"
	class="flex max-h-[90vh] flex-col overflow-hidden p-0 sm:max-w-2xl lg:max-w-5xl"
>
	{#if selectedCat}
		<!-- HEADER FIXE -->
		<Dialog.Header class="px-6 pt-6">
			<Dialog.Title class="text-2xl">
				{selectedCat.name}
				<div class="flex items-center gap-2 text-sm text-muted-foreground">
					<SexIcon sex={selectedCat.sex} class="size-6" />
					<span>{getAgeBadge(selectedCat.birthDate)}</span>
					<span aria-hidden="true">·</span>
					<!-- Sa page : le lien à partager (et celui que lit Google) -->
					<a
						href={resolve(`adoptions/chat/${catParam(selectedCat)}`)}
						class="inline-flex items-center gap-1 font-medium text-primary-text underline-offset-4 hover:underline"
					>
						Voir sa page
						<ArrowRight class="size-3.5" aria-hidden="true" />
					</a>
				</div>
			</Dialog.Title>
		</Dialog.Header>

		<!-- CORPS SCROLLABLE -->
		<div class="flex-1 space-y-6 overflow-y-auto px-6 py-5">
			<CatGallery cat={selectedCat} />
			<CatFacts cat={selectedCat} columnsClass="grid-cols-1 md:grid-cols-3" />
		</div>

		<!-- FOOTER FIXE -->
		<Dialog.Footer class="px-6 pb-6 sm:justify-end">
			{#if selectedCat.reservedAt}
				<!-- Réservé : une famille est en cours, plus de demande possible -->
				<p
					class="flex items-center gap-2 rounded-xl bg-primary/10 px-3 py-2 text-sm text-primary-text sm:mr-auto"
				>
					<Heart class="size-4 shrink-0" aria-hidden="true" />
					{selectedCat.name ?? 'Ce chat'} est réservé : une famille est en cours d’adoption.
				</p>
				<Dialog.Close>
					{#snippet child({ props })}
						<Button {...props} variant="outline">Voir les autres chats</Button>
					{/snippet}
				</Dialog.Close>
			{:else}
				<p class="text-xs text-muted-foreground sm:mr-auto">
					Un formulaire en ligne, puis une bénévole vous recontacte.
				</p>
				<Button href={resolve(`adoptions/chat/${catParam(selectedCat)}/demande`)}
					>Offrir un foyer</Button
				>
			{/if}
		</Dialog.Footer>
	{/if}
</Dialog.Content>
