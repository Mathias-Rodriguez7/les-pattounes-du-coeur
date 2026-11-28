<script lang="ts">
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { buttonVariants } from '#lib/components/ui/button/index.ts';
	import { Mail, Phone } from '@lucide/svelte';
	import type { OrgPerson } from '#lib/organigramme/build.ts';
	import { poleColor } from '#lib/constants/organigramme.ts';

	// La fiche d'une personne de l'organigramme : ses casquettes, et de quoi la joindre
	interface Props {
		person: OrgPerson | null;
		open: boolean;
	}

	let { person, open = $bindable() }: Props = $props();

	const tone = $derived(
		person?.color ? poleColor(person.color).dot : 'bg-muted text-foreground ring-border'
	);
</script>

<Dialog.Root bind:open>
	<Dialog.Content class="sm:max-w-sm">
		{#if person}
			<Dialog.Header class="flex-row items-center gap-4 space-y-0 text-left">
				<span
					aria-hidden="true"
					class="inline-flex size-14 shrink-0 items-center justify-center rounded-full text-base font-semibold ring-2 {tone}"
				>
					{person.initials}
				</span>
				<div class="min-w-0">
					<Dialog.Title class="truncate">{person.name}</Dialog.Title>
					<Dialog.Description>{person.titles[0] ?? 'Bénévole'}</Dialog.Description>
				</div>
			</Dialog.Header>
			{#if person.titles.length > 1}
				<ul class="flex flex-wrap gap-1.5" aria-label="Ses casquettes">
					{#each person.titles.slice(1) as title (title)}
						<li class="rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">{title}</li>
					{/each}
				</ul>
			{/if}
			<div class="grid grid-cols-2 gap-2">
				<a href="tel:{person.phone}" class={buttonVariants({ variant: 'outline' })}>
					<Phone class="size-4" /> Appeler
				</a>
				<a href="mailto:{person.email}" class={buttonVariants({ variant: 'outline' })}>
					<Mail class="size-4" /> Écrire
				</a>
			</div>
			<p class="text-center text-sm text-muted-foreground">
				{person.phone} · <span class="break-all">{person.email}</span>
			</p>
		{/if}
	</Dialog.Content>
</Dialog.Root>
