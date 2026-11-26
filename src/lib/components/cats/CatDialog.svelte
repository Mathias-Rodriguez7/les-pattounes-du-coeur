<script lang="ts">
	import * as Dialog from '#lib/components/ui/dialog/index.ts';
	import { Button } from '#lib/components/ui/button/index.js';
	import BooleanIcon from '#lib/components/icons/BooleanIcon.svelte';
	import SexIcon from '#lib/components/cats/SexIcon.svelte';
	import SectionCard from '#lib/components/cards/SectionCard.svelte';
	import type { CatPublic } from '#lib/types/cat.ts';
	import { focalPointStyle, hairLabel, getLabel } from '#lib/utils/catHelpers.ts';
	import { getAgeBadge, formatAge } from '#lib/utils/age.ts';
	import { CAT_SECTION_CONFIG } from '#lib/constants/cat.ts';
	import { Heart, Play } from '@lucide/svelte';
	import { publicMediaUrl } from '#lib/media/urls.ts';

	let { selectedCat }: { selectedCat: CatPublic | null } = $props();

	// ----- Médias -----

	const gallery = $derived(
		(selectedCat?.media ?? []).filter((m) => m.file.type === 'IMAGE' || m.file.type === 'VIDEO')
	);

	let currentIndex = $state(0);

	$effect(() => {
		if (selectedCat) currentIndex = 0;
	});

	const current = $derived(gallery[currentIndex] ?? null);

	// ----- Dérivés métier -----

	const compatibilities = $derived(
		selectedCat
			? [
					{ key: 'dog', label: 'Chien', value: selectedCat.isOkDog ?? false },
					{ key: 'cat', label: 'Chat', value: selectedCat.isOkCat ?? false },
					{ key: 'child', label: 'Enfant', value: selectedCat.isOkChild ?? false },
					{ key: 'outside', label: 'Accès extérieur', value: selectedCat.isOutside ?? false }
				]
			: []
	);
</script>

<Dialog.Content size="lg" class="flex max-h-[90vh] flex-col overflow-hidden p-0 sm:max-w-2xl">
	{#if selectedCat}
		<!-- HEADER FIXE -->
		<Dialog.Header class="px-6 pt-6">
			<Dialog.Title class="text-2xl">
				{selectedCat.name}
				<div class="flex items-center gap-2 text-sm text-muted-foreground">
					<SexIcon sex={selectedCat.sex} class="size-6" />
					<span>{getAgeBadge(selectedCat.birthDate)}</span>
				</div>
			</Dialog.Title>
		</Dialog.Header>

		<!-- CORPS SCROLLABLE -->
		<div class="flex-1 space-y-6 overflow-y-auto px-6 py-5">
			<!-- GALERIE -->
			{#if current}
				<div class="space-y-2">
					<div class="overflow-hidden rounded-2xl bg-black">
						{#if current.file.type === 'VIDEO'}
							<video
								src={publicMediaUrl(current.file.storageKey)}
								controls
								preload="metadata"
								class="h-72 w-full object-contain"
								aria-label={current.file.originalName ?? `Vidéo de ${selectedCat.name}`}
							>
								<track kind="captions" />
							</video>
						{:else}
							<img
								src={publicMediaUrl(current.file.storageKey)}
								alt={selectedCat.name ?? selectedCat.catNumber}
								class="h-72 w-full object-cover"
								style={focalPointStyle(current)}
							/>
						{/if}
					</div>

					{#if gallery.length > 1}
						<div class="flex gap-2 overflow-x-auto pb-1">
							{#each gallery as m, i (m.id)}
								<button
									type="button"
									onclick={() => (currentIndex = i)}
									class="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg border-2 transition-all {i ===
									currentIndex
										? 'border-primary'
										: 'border-transparent opacity-60 hover:opacity-100'}"
									aria-label={m.file.type === 'VIDEO' ? `Vidéo ${i + 1}` : `Photo ${i + 1}`}
								>
									{#if m.file.type === 'VIDEO'}
										<!-- Vignette vidéo : fond sombre avec icône play -->
										<div class="flex h-full w-full items-center justify-center bg-black">
											<Play class="h-5 w-5 text-white" />
										</div>
									{:else}
										<img
											src={publicMediaUrl(m.file.storageKey)}
											alt=""
											class="h-full w-full object-cover"
											style={focalPointStyle(m)}
										/>
									{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{/if}

			<!-- profil / santé -->
			<section class="grid grid-cols-3 gap-4">
				<SectionCard
					icon={CAT_SECTION_CONFIG.profile.icon}
					title={CAT_SECTION_CONFIG.profile.label}
					color={CAT_SECTION_CONFIG.profile.color}
				>
					<div class="grid gap-3 text-sm">
						<div class="flex justify-between">
							<span class="text-muted-foreground">Nom</span><span>{selectedCat.name ?? '—'}</span>
						</div>
						<div class="flex justify-between">
							<span class="text-muted-foreground">Âge</span><span
								>{formatAge(selectedCat.birthDate)}</span
							>
						</div>
						<div class="flex justify-between">
							<span class="text-muted-foreground">Couleur</span><span
								>{selectedCat.color ?? '—'}</span
							>
						</div>
						<div class="flex justify-between">
							<span class="text-muted-foreground">Poil</span><span
								>{getLabel(hairLabel, selectedCat.hairLength)}</span
							>
						</div>
					</div>
				</SectionCard>

				<!-- COMPATIBILITÉS -->
				<SectionCard
					icon={CAT_SECTION_CONFIG.compatibility.icon}
					title={CAT_SECTION_CONFIG.compatibility.label}
					color={CAT_SECTION_CONFIG.compatibility.color}
				>
					<div class="grid gap-3 text-sm">
						{#each compatibilities as c (c.key)}
							<div class="flex justify-between">
								<span class="text-muted-foreground">{c.label}</span>
								<BooleanIcon value={c.value} />
							</div>
						{/each}
					</div>
				</SectionCard>

				<SectionCard
					icon={CAT_SECTION_CONFIG.health.icon}
					title={CAT_SECTION_CONFIG.health.label}
					color={CAT_SECTION_CONFIG.health.color}
				>
					<div class="grid gap-3 text-sm">
						<div class="flex justify-between">
							<span class="text-muted-foreground">Stérilisé·e</span><BooleanIcon
								value={(selectedCat.isSterilize ?? false) ||
									(selectedCat.isAlreadySterilized ?? false)}
							/>
						</div>
						<div class="flex justify-between">
							<span class="text-muted-foreground">Identifié·e</span><BooleanIcon
								value={selectedCat.isIdentify ?? false}
							/>
						</div>
						<div class="flex justify-between">
							<span class="text-muted-foreground">Test FIV</span><BooleanIcon
								value={selectedCat.isFivTest ?? false}
							/>
						</div>
						<div class="flex justify-between">
							<span class="text-muted-foreground">Vermifuge</span><BooleanIcon
								value={selectedCat.isDeworming ?? false}
							/>
						</div>
					</div>
				</SectionCard>
			</section>

			<!-- DESCRIPTION -->
			{#if selectedCat.description}
				<SectionCard
					icon={CAT_SECTION_CONFIG.description.icon}
					title={CAT_SECTION_CONFIG.description.label}
					color={CAT_SECTION_CONFIG.description.color}
				>
					<p class="ml-6 text-sm leading-relaxed text-muted-foreground">
						{selectedCat.description}
					</p>
				</SectionCard>
			{/if}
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
				<Button href={`/adoptions/chat/${selectedCat.id}`}>Offrir un foyer</Button>
			{/if}
		</Dialog.Footer>
	{/if}
</Dialog.Content>
