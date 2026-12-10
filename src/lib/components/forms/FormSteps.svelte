<script lang="ts">
	// L'en-tête des formulaires en étapes, le même partout (maquette A « En étapes ») :
	// « Étape 2 sur 3 : Où », puis une barre en segments avec le nom de chaque étape.
	// Avant : une barre de progression sous le formulaire et « Étape 2 / 3 », différente par page.
	let { steps, current }: { steps: string[]; current: number } = $props();
</script>

<nav aria-label="Étapes du formulaire" class="space-y-2">
	<p class="text-sm font-semibold text-muted-foreground">
		Étape {current} sur {steps.length} :
		<span class="text-foreground">{steps[current - 1]}</span>
	</p>
	<ol class="grid gap-1.5" style="grid-template-columns: repeat({steps.length}, minmax(0, 1fr))">
		{#each steps as label, i (label)}
			{@const n = i + 1}
			<li aria-current={n === current ? 'step' : undefined} class="flex flex-col gap-1.5">
				<span
					aria-hidden="true"
					class="h-1.5 rounded-full transition-colors {n <= current
						? 'bg-primary'
						: 'bg-primary/15'}"
				></span>
				<span
					class="truncate text-xs font-bold {n === current
						? 'text-primary-text'
						: n < current
							? 'text-foreground'
							: 'text-muted-foreground'}"
				>
					{label}
					{#if n < current}<span class="sr-only">(fait)</span>{/if}
				</span>
			</li>
		{/each}
	</ol>
</nav>
