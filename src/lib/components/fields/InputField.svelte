<script lang="ts">
	import { Input } from '#lib/components/ui/input/index.js';
	import FieldError from './FieldError.svelte';
	import { localFieldError } from '#lib/forms/fieldValidation.ts';
	import { autofillFor, getAutofill } from '#lib/forms/autofill.ts';
	import type { FullAutoFill } from 'svelte/elements';

	type Props = {
		id?: string;
		label?: string;
		name?: string;
		value?: string | number;
		type?: string;
		placeholder?: string;
		error?: string;
		disabled?: boolean;
		required?: boolean;
		size?: 'sm' | 'md' | 'lg';
		/** Rien : déduit du nom dans un formulaire public (lib/forms/autofill.ts) */
		autocomplete?: FullAutoFill;
		/** La question en gras, comme les pastilles « tiles » / « segmented » (formulaires en étapes) */
		emphasis?: boolean;
	};

	let {
		id,
		name = id,
		label,
		value = $bindable(),
		type = 'text',
		placeholder,
		error = '',
		disabled = false,
		required = false,
		size = 'md',
		autocomplete,
		emphasis = false
	}: Props = $props();

	// Le formulaire public qui contient ce champ (contact / personne) : le navigateur peut préremplir
	const autofillLevel = getAutofill();
	const autocompleteValue = $derived(autocomplete ?? autofillFor(name, autofillLevel));
	// Un téléphone : clavier numérique sur mobile ; un code postal : chiffres seulement
	const inputType = $derived(name === 'phone' && type === 'text' ? 'tel' : type);
	const inputMode = $derived(name === 'postalCode' ? ('numeric' as const) : undefined);

	// Vérifié quand on quitte le champ (obligatoire vide, email mal écrit) ; l'erreur du serveur passe avant
	let touched = $state(false);
	const shownError = $derived(error || (touched ? localFieldError({ value, required, type }) : ''));
	const errorId = $derived(id ? `${id}-error` : undefined);

	const sizeClasses = {
		sm: 'text-xs h-8',
		md: 'text-sm h-9',
		lg: 'text-base h-10'
	};
</script>

<div class="space-y-2">
	{#if label}
		<label for={id} class={emphasis ? 'text-base font-bold' : 'text-xs font-medium text-gray-700'}>
			{label}
			{#if required}
				<span class="text-red-500">*</span>
			{/if}
		</label>
	{/if}

	<Input
		{id}
		{name}
		type={inputType}
		bind:value
		{placeholder}
		autocomplete={autocompleteValue}
		inputmode={inputMode}
		{disabled}
		{required}
		onblur={() => (touched = true)}
		aria-invalid={shownError ? 'true' : undefined}
		aria-describedby={shownError ? errorId : undefined}
		class={`${sizeClasses[size]} placeholder:text-muted-foreground/60 placeholder:italic ${shownError ? 'border-red-500' : ''}`}
	/>

	<FieldError id={errorId} error={shownError} />
</div>
