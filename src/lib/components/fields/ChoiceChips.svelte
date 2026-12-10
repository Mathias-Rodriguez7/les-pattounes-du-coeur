<script lang="ts" generics="T extends string">
	import FieldError from './FieldError.svelte';

	// Un choix parmi quelques options, en pastilles (« 1 · 2 à 3 · Plus »). Ce sont de vrais
	// boutons radio (cachés, la pastille est leur étiquette) : clavier (flèches), lecteur d'écran
	// et envoi du formulaire marchent comme un champ normal.
	interface Props {
		id: string;
		name: string;
		label: string;
		options: { value: T; label: string }[];
		/** null / undefined : rien de choisi */
		value: T | null | undefined;
		required?: boolean;
		error?: string;
		/** Appelé à chaque choix (ex : effacer l'erreur) */
		onChange?: (value: T) => void;
		/**
		 * pills (défaut) : petites pastilles à la suite ;
		 * tiles : grandes tuiles sur 2 colonnes (des choix longs : « Chat blessé ou malade ») ;
		 * segmented : boutons de même largeur sur une ligne (des choix courts : Oui / Non).
		 * tiles et segmented : la question en gras, plus grande (maquette A des formulaires en étapes)
		 */
		variant?: 'pills' | 'tiles' | 'segmented';
	}

	let {
		id,
		name,
		label,
		options,
		value = $bindable(),
		required = false,
		error,
		onChange,
		variant = 'pills'
	}: Props = $props();

	const big = $derived(variant !== 'pills');
	// Tuiles : 2 colonnes, la dernière prend toute la ligne si elle est seule
	const groupClass = $derived(
		variant === 'tiles'
			? 'grid grid-cols-2 gap-2 [&>label:last-child:nth-child(odd)]:col-span-2'
			: variant === 'segmented'
				? 'grid gap-2'
				: 'flex flex-wrap gap-1.5'
	);
	const shapeClass = $derived(
		variant === 'tiles'
			? 'flex h-full min-h-14 w-full rounded-2xl px-3 py-2 text-left'
			: variant === 'segmented'
				? 'flex min-h-12 w-full justify-center rounded-full px-3 py-2 text-center'
				: 'inline-flex min-h-8 rounded-full px-3 py-1'
	);

	const errorId = $derived(`${id}-error`);
</script>

<fieldset {id} class="grid gap-1.5">
	<legend id="{id}-label" class="mb-1.5 {big ? 'text-base font-bold' : 'text-sm font-medium'}">
		{label}{#if required}<span class="text-primary-text" aria-hidden="true"> *</span><span
				class="sr-only"
			>
				(obligatoire)</span
			>{/if}
	</legend>
	<div
		class={groupClass}
		style={variant === 'segmented'
			? `grid-template-columns: repeat(${options.length}, minmax(0, 1fr))`
			: undefined}
		role="radiogroup"
		aria-labelledby="{id}-label"
		aria-required={required ? 'true' : undefined}
		aria-invalid={error ? 'true' : undefined}
		aria-describedby={error ? errorId : undefined}
	>
		{#each options as option (option.value)}
			<label class="cursor-pointer {big ? 'flex' : ''}">
				<input
					type="radio"
					class="peer sr-only"
					{name}
					value={option.value}
					checked={value === option.value}
					onchange={() => {
						value = option.value;
						onChange?.(option.value);
					}}
				/>
				<span
					class="{shapeClass} items-center border text-sm transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-1 {value ===
					option.value
						? `border-primary bg-primary/10 text-primary-text ${big ? 'font-bold ring-1 ring-primary' : 'font-medium'}`
						: error
							? 'border-red-300 hover:bg-muted'
							: `border-border hover:bg-muted ${big ? 'bg-background font-semibold' : ''}`}"
				>
					{option.label}
				</span>
			</label>
		{/each}
	</div>
	<FieldError id={errorId} {error} />
</fieldset>
