<script lang="ts">
	import type { HTMLAttributes } from 'svelte/elements';
	import { cn, type WithElementRef } from '#lib/utils.js';

	// as : la balise produite. Un vrai titre (h1, h2…) quand la carte porte le titre de la page
	// ou d'une section ; div par défaut (avant : role="heading" + aria-level à chaque fois)
	let {
		ref = $bindable(null),
		class: className,
		as = 'div',
		children,
		...restProps
	}: WithElementRef<HTMLAttributes<HTMLElement>> & {
		as?: 'div' | 'h1' | 'h2' | 'h3';
	} = $props();
</script>

<svelte:element
	this={as}
	bind:this={ref}
	data-slot="card-title"
	class={cn('text-base leading-normal font-medium group-data-[size=sm]/card:text-sm', className)}
	{...restProps}
>
	{@render children?.()}
</svelte:element>
