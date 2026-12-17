<script lang="ts">
	import { resolve } from '$app/paths';
	import { buttonVariants } from '#lib/components/ui/button/index.js';
	import { Heart } from '@lucide/svelte';

	// La page d'un chat qui n'est plus à l'adoption (410). Adopté : sa photo et
	// « a trouvé une famille » ; sinon un simple message. Dans les deux cas, vers les autres chats
	let { cat }: { cat: { name: string | null; adopted: boolean; photo: string | null } } = $props();

	const title = $derived(
		cat.adopted
			? `${cat.name ?? 'Ce chat'} a trouvé une famille`
			: `${cat.name ?? 'Ce chat'} n’est plus à l’adoption`
	);
</script>

<svelte:head>
	<title>{title} – Les Pattounes du Cœur</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<div class="flex min-h-[60dvh] items-center justify-center px-4 py-12">
	<div class="flex max-w-md flex-col items-center gap-5 text-center">
		{#if cat.photo}
			<img
				src={cat.photo}
				alt={`Photo de ${cat.name ?? 'ce chat'}`}
				class="size-40 rounded-full object-cover shadow-md"
			/>
		{:else}
			<img src="/img/leegloo-chat-soutenir.webp" alt="" width="280" height="282" class="w-36" />
		{/if}
		<h1 class="flex items-center gap-2 text-2xl font-bold sm:text-3xl">
			{title}
			{#if cat.adopted}<Heart class="size-6 shrink-0 text-primary" aria-hidden="true" />{/if}
		</h1>
		<p class="text-muted-foreground">
			{#if cat.adopted}
				Merci à tous ceux qui ont partagé son annonce. D’autres chats attendent encore leur famille.
			{:else}
				D’autres chats attendent encore leur famille.
			{/if}
		</p>
		<a href={resolve('adoptions/chat')} class="{buttonVariants()} rounded-full">
			Voir les chats à adopter
		</a>
	</div>
</div>
