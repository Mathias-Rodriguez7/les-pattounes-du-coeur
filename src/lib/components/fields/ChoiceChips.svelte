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
	}

	let {
		id,
		name,
		label,
		options,
		value = $bindable(),
		required = false,
		error,
		onChange
	}: Props = $props();

	const errorId = $derived(`${id}-error`);
</script>

<fieldset {id} class="grid gap-1.5">
	<legend id="{id}-label" class="mb-1.5 text-sm font-medium">
		{label}{#if required}<span class="text-primary-text" aria-hidden="true"> *</span><span
				class="sr-only"
			>
				(obligatoire)</span
			>{/if}
	</legend>
	<div
		class="flex flex-wrap gap-1.5"
		role="radiogroup"
		aria-labelledby="{id}-label"
		aria-required={required ? 'true' : undefined}
		aria-invalid={error ? 'true' : undefined}
		aria-describedby={error ? errorId : undefined}
	>
		{#each options as option (option.value)}
			<label class="cursor-pointer">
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
					class="inline-flex min-h-8 items-center rounded-full border px-3 py-1 text-sm transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-1 {value ===
					option.value
						? 'border-primary bg-primary/10 font-medium text-primary-text'
						: error
							? 'border-red-300 hover:bg-muted'
							: 'border-border hover:bg-muted'}"
				>
					{option.label}
				</span>
			</label>
		{/each}
	</div>
	<FieldError id={errorId} {error} />
</fieldset>
