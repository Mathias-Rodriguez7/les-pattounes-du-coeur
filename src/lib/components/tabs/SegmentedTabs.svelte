<script lang="ts" generics="T extends string">
	import type { Component } from 'svelte';

	// Des onglets « pilule » : l'onglet choisi est plein (couleur de l'appli), avec une icône
	// et un nombre. Le même style partout (dashboard, page Chats…).
	interface Tab {
		key: T;
		label: string;
		/** Sur téléphone (mode compact) : un libellé plus court (« Publi. ») */
		shortLabel?: string;
		icon?: Component<{ class?: string }>;
		/** Le nombre affiché dans l'onglet (rien si 0 ou absent) */
		count?: number;
		/** La couleur de la pastille du nombre (ex : rouge s'il y a de l'urgent) */
		countClass?: string;
	}

	interface Props {
		tabs: Tab[];
		value: T;
		/** Appelé quand on change d'onglet (ex : vider la sélection) */
		onChange?: (key: T) => void;
		label?: string;
		/** Sur téléphone : sans icône, libellés courts, moins d'espace (tout tient sur une ligne) */
		compact?: boolean;
	}

	let { tabs, value = $bindable(), onChange, label, compact = false }: Props = $props();
</script>

<div
	role="tablist"
	aria-label={label}
	class="inline-flex gap-1 rounded-2xl border border-border bg-card p-1"
>
	{#each tabs as tab (tab.key)}
		{@const active = value === tab.key}
		<button
			type="button"
			role="tab"
			aria-selected={active}
			onclick={() => {
				if (active) return;
				value = tab.key;
				onChange?.(tab.key);
			}}
			class="flex h-10 items-center rounded-xl text-sm font-medium whitespace-nowrap transition-colors {compact
				? 'gap-1.5 px-2.5 sm:gap-2 sm:px-4'
				: 'gap-2 px-4'} {active
				? 'bg-primary text-primary-foreground shadow-sm'
				: 'text-muted-foreground hover:bg-muted hover:text-foreground'}"
		>
			{#if tab.icon}<tab.icon class="size-4 {compact ? 'hidden sm:block' : ''}" />{/if}
			{#if compact && tab.shortLabel}
				<!-- Le libellé court se voit sur téléphone ; le lecteur d'écran lit toujours le complet -->
				<span aria-hidden="true" class="sm:hidden">{tab.shortLabel}</span>
				<!-- sm:whitespace-nowrap : not-sr-only remet le retour à la ligne (« Tous / les / SOS ») -->
				<span class="sr-only sm:not-sr-only sm:whitespace-nowrap">{tab.label}</span>
			{:else}
				{tab.label}
			{/if}
			{#if tab.count}
				<span
					class="rounded-md px-1.5 text-xs font-semibold {tab.countClass ??
						(active
							? 'bg-primary-foreground/20 text-primary-foreground'
							: 'bg-muted text-muted-foreground')}"
				>
					{tab.count}
				</span>
			{/if}
		</button>
	{/each}
</div>
