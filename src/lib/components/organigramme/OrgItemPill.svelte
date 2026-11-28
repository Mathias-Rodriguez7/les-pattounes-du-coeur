<script lang="ts">
	import { Mail } from '@lucide/svelte';
	import { brandIcon } from '#lib/constants/brandIcons.ts';
	import type { PoleTone } from '#lib/constants/organigramme.ts';

	// Un nom d'une tuile « En soutien » (Instagram, Almo…) en pastille : le logo de la marque
	// quand on le connaît (réseaux sociaux), sinon une enveloppe (newsletter) ou l'initiale.
	interface Props {
		name: string;
		tone: PoleTone;
	}

	let { name, tone }: Props = $props();

	const brand = $derived(brandIcon(name));
	const isNewsletter = $derived(/newsletter|lettre/i.test(name));
</script>

<span
	class="inline-flex items-center gap-2 rounded-full py-1 pr-3.5 pl-1 text-sm font-medium {tone.pill}"
>
	{#if brand}
		<span
			aria-hidden="true"
			class="inline-flex size-7 shrink-0 items-center justify-center rounded-full"
			style:background-color={brand.hex}
		>
			<svg viewBox="0 0 24 24" class="size-4 fill-white"><path d={brand.path} /></svg>
		</span>
	{:else}
		<span
			aria-hidden="true"
			class="inline-flex size-7 shrink-0 items-center justify-center rounded-full border text-xs font-bold {tone.col}"
		>
			{#if isNewsletter}<Mail class="size-3.5" />{:else}{name.charAt(0).toUpperCase()}{/if}
		</span>
	{/if}
	{name}
</span>
