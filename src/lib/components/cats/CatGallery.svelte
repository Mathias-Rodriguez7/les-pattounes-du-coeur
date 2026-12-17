<script lang="ts">
	import type { CatPublic } from '#lib/types/cat.ts';
	import { focalPointStyle } from '#lib/utils/catHelpers.ts';
	import { publicMediaUrl } from '#lib/media/urls.ts';
	import { Play } from '@lucide/svelte';

	// La galerie d'un chat (photos et vidéos, la principale d'abord) : la fenêtre de la liste
	// des adoptions et la page du chat
	let { cat, heightClass = 'h-72' }: { cat: CatPublic; heightClass?: string } = $props();

	const gallery = $derived(
		cat.media.filter((m) => m.file.type === 'IMAGE' || m.file.type === 'VIDEO')
	);
	let currentIndex = $state(0);
	// Un autre chat : on repart de sa première photo
	$effect(() => {
		void cat.id;
		currentIndex = 0;
	});
	const current = $derived(gallery[currentIndex] ?? null);
</script>

<!-- GALERIE -->
{#if current}
	<div class="space-y-2">
		<div class="overflow-hidden rounded-2xl bg-black">
			{#if current.file.type === 'VIDEO'}
				<video
					src={publicMediaUrl(current.file.storageKey)}
					controls
					preload="metadata"
					class="{heightClass} w-full object-contain"
					aria-label={current.file.originalName ?? `Vidéo de ${cat.name}`}
				>
					<track kind="captions" />
				</video>
			{:else}
				<img
					src={publicMediaUrl(current.file.storageKey)}
					alt={cat.name ?? cat.catNumber}
					class="{heightClass} w-full object-cover"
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
