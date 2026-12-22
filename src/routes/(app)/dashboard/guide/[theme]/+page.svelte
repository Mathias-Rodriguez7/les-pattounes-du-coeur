<script lang="ts">
	import { resolve } from '$app/paths';
	import { afterNavigate } from '$app/navigation';
	import { onMount } from 'svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import { ArrowLeft, ArrowRight, ChevronDown, Info } from '@lucide/svelte';
	import GuideIcon from '#lib/components/guide/GuideIcon.svelte';
	import { Separator } from '#lib/components/ui/separator/index.js';
	import { fade, fly } from '#lib/utils/motion.ts';
	import { anyPath } from '#lib/utils/paths.ts';
	import type { PageData } from './$types';

	// Le guide d'utilisation (test UX, bloc Dashboard) : le sommaire à gauche (tous les thèmes de
	// son rôle, celui ouvert déplié), les sections repliables à droite, avec un lien vers le bon écran.
	// Sur téléphone, le sommaire est replié au-dessus.
	let { data }: { data: PageData } = $props();

	const theme = $derived(data.theme);
	const themeHref = (id: string) => resolve(`dashboard/guide/${id}`);

	// Les sections ouvertes (plusieurs à la fois) : en arrivant sur un thème, la première, ou celle
	// du lien (#creer-le-chat) ; un clic dans le sommaire ouvre sa section sans fermer les autres
	let openIds = new SvelteSet<string>();
	function sectionFromHash() {
		const hash = decodeURIComponent(location.hash.slice(1));
		return theme.sections.some((section) => section.id === hash) ? hash : null;
	}
	function openOnArrival() {
		openIds.clear();
		openIds.add(sectionFromHash() ?? theme.sections[0].id);
	}
	function openFromHash() {
		const id = sectionFromHash();
		if (id) openIds.add(id);
	}
	afterNavigate(openOnArrival);
	onMount(() => {
		window.addEventListener('hashchange', openFromHash);
		return () => window.removeEventListener('hashchange', openFromHash);
	});
</script>

<svelte:head>
	<title>Guide : {theme.title} – Les Pattounes du Cœur</title>
</svelte:head>

{#snippet toc()}
	<nav aria-label="Sommaire du guide" class="flex flex-col gap-1">
		{#each data.themes as item (item.id)}
			{@const current = item.id === theme.id}
			<a
				href={themeHref(item.id)}
				aria-current={current ? 'page' : undefined}
				class="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors {current
					? 'bg-primary/10 text-primary-text'
					: 'hover:bg-muted'}"
			>
				<GuideIcon name={item.icon} class="size-4 shrink-0" />
				{item.title}
			</a>
			{#if current}
				<ul class="mb-1 ml-5 flex flex-col border-l border-primary/20 pl-3">
					{#each item.sections as section (section.id)}
						<li>
							<a
								href="#{section.id}"
								class="block rounded-lg px-2 py-1.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
								>{section.title}</a
							>
						</li>
					{/each}
				</ul>
			{/if}
		{/each}
	</nav>
{/snippet}

<div in:fade={{ duration: 200 }}>
	<div in:fly={{ y: 20, duration: 300 }} class="flex flex-col gap-4 p-4 sm:gap-6 sm:p-6 lg:p-10">
		<nav aria-label="Fil d’Ariane" class="flex items-center gap-2 text-sm text-muted-foreground">
			<a href={themeHref(data.themes[0].id)} class="font-semibold text-primary-text hover:underline"
				>Guide d’utilisation</a
			>
			<span aria-hidden="true">›</span>
			<span>{theme.title}</span>
		</nav>

		<div class="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)] lg:items-start">
			<!-- Ordinateur : le sommaire reste visible en faisant défiler -->
			<aside class="hidden rounded-3xl bg-card p-3 shadow-sm lg:sticky lg:top-6 lg:block">
				<p class="px-3 pt-1 pb-2 text-xs font-bold tracking-wider text-muted-foreground uppercase">
					Sommaire
				</p>
				{@render toc()}
			</aside>

			<!-- Téléphone : le sommaire replié au-dessus du thème -->
			<details class="group rounded-3xl bg-card shadow-sm lg:hidden">
				<summary
					class="flex cursor-pointer list-none items-center gap-3 rounded-3xl p-4 font-semibold [&::-webkit-details-marker]:hidden"
				>
					<span class="flex-1">Sommaire du guide</span>
					<ChevronDown
						class="size-5 text-muted-foreground transition-transform group-open:rotate-180"
						aria-hidden="true"
					/>
				</summary>
				<div class="px-2 pb-3">{@render toc()}</div>
			</details>

			<article class="flex min-w-0 flex-col gap-8 rounded-3xl bg-card p-5 shadow-sm sm:p-8">
				<header class="flex items-center gap-4">
					<span
						class="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary-text"
					>
						<GuideIcon name={theme.icon} class="size-6" />
					</span>
					<div class="flex flex-col gap-0.5">
						<h1 class="text-2xl font-bold sm:text-3xl">{theme.title}</h1>
						<p class="text-muted-foreground">{theme.summary}</p>
					</div>
				</header>

				<!-- Les sections repliables : on en ouvre autant qu'on veut -->
				<div class="flex flex-col gap-2.5">
					{#each theme.sections as section (section.id)}
						{@const isOpen = openIds.has(section.id)}
						<details
							id={section.id}
							open={isOpen}
							ontoggle={(event) => {
								if (event.currentTarget.open) openIds.add(section.id);
								else openIds.delete(section.id);
							}}
							class="group scroll-mt-6 rounded-2xl border border-border/70 open:bg-primary/[0.02]"
						>
							<summary
								class="flex cursor-pointer list-none items-center gap-3 rounded-2xl px-4 py-3.5 sm:px-5 [&::-webkit-details-marker]:hidden"
							>
								<h2 class="flex-1 font-bold">{section.title}</h2>
								<span class="text-sm text-muted-foreground">
									{section.steps.length}
									{section.steps.length > 1 ? 'étapes' : 'étape'}
								</span>
								<ChevronDown
									class="size-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
									aria-hidden="true"
								/>
							</summary>
							<div class="flex flex-col gap-4 px-4 pt-1 pb-5 sm:px-5">
								<ol class="flex flex-col gap-4">
									{#each section.steps as step (step.title)}
										<li class="flex gap-3">
											<GuideIcon
												name={step.icon}
												class="mt-0.5 size-[18px] shrink-0 text-primary-text"
											/>
											<div class="flex min-w-0 flex-col gap-1">
												<p class="font-semibold">{step.title}</p>
												<p class="max-w-prose text-sm leading-relaxed text-muted-foreground">
													{step.text}
												</p>
												{#if step.link}
													<a
														href={resolve(anyPath(step.link.href))}
														class="inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-primary-text hover:underline"
													>
														{step.link.label}
														<ArrowRight class="size-4" aria-hidden="true" />
													</a>
												{/if}
											</div>
										</li>
									{/each}
								</ol>
								{#if section.tip}
									<p
										class="flex max-w-prose gap-2.5 rounded-xl bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-900"
									>
										<Info class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
										{section.tip}
									</p>
								{/if}
							</div>
						</details>
					{/each}
				</div>

				<!-- Thème précédent / suivant -->
				<Separator />
				<footer class="-mt-3 flex flex-wrap justify-between gap-3 text-sm font-semibold">
					{#if data.previous}
						<a
							href={themeHref(data.previous.id)}
							class="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground"
						>
							<ArrowLeft class="size-4" aria-hidden="true" />
							{data.previous.title}
						</a>
					{:else}
						<span></span>
					{/if}
					{#if data.next}
						<a
							href={themeHref(data.next.id)}
							class="inline-flex items-center gap-1.5 text-primary-text hover:underline"
						>
							{data.next.title}
							<ArrowRight class="size-4" aria-hidden="true" />
						</a>
					{/if}
				</footer>
			</article>
		</div>
	</div>
</div>
