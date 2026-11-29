<script lang="ts">
	import { POLE_COLORS, POLE_COLOR_KEYS } from '#lib/constants/organigramme.ts';

	// Choisir la couleur d'un pôle (des pastilles). Envoie `name` = la clé.
	interface Props {
		value: string;
		name?: string;
	}

	let { value = $bindable(), name = 'color' }: Props = $props();
</script>

<fieldset>
	<legend class="mb-2 text-sm font-medium">Couleur</legend>
	<div class="flex flex-wrap gap-2" role="radiogroup" aria-label="Couleur du pôle">
		{#each POLE_COLOR_KEYS as key (key)}
			{@const c = POLE_COLORS[key]}
			<button
				type="button"
				role="radio"
				aria-checked={value === key}
				onclick={() => (value = key)}
				class="flex items-center gap-1.5 rounded-full border py-1 pr-3 pl-1 text-xs font-medium {c.head} {value ===
				key
					? 'outline-2 outline-offset-1 outline-primary'
					: 'border-transparent'}"
			>
				<span class="size-5 rounded-full border {c.col}"></span>
				{c.label}
			</button>
		{/each}
	</div>
	<input type="hidden" {name} {value} />
</fieldset>
