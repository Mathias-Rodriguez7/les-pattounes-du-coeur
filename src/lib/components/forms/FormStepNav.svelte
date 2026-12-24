<script lang="ts">
	import { Button } from '#lib/components/ui/button/index.js';
	import { ChevronLeft, ChevronRight, LoaderCircle } from '@lucide/svelte';
	import FormPrivacyNotice from './FormPrivacyNotice.svelte';

	// La navigation des formulaires en étapes, la même partout (maquette A « En étapes ») :
	// un vrai bouton principal « Suivant : <étape suivante> » (avant : un lien texte, review frontend),
	// « Précédent » en bouton discret, et l'envoi à la dernière étape.
	interface Props {
		step: number;
		steps: string[];
		submitLabel: string;
		submitting?: boolean;
		onPrev: () => void;
		onNext: () => void;
	}

	let { step, steps, submitLabel, submitting = false, onPrev, onNext }: Props = $props();

	const isLast = $derived(step >= steps.length);
	const nextLabel = $derived(steps[step]);
</script>

<!-- Dernière étape : la ligne RGPD et le lien vers Confidentialité, juste avant l'envoi -->
{#if isLast}
	<div class="pt-6"><FormPrivacyNotice /></div>
{/if}

<div
	class="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between {isLast
		? 'pt-3'
		: 'pt-6'}"
>
	{#if step > 1}
		<Button type="button" variant="ghost" class="rounded-full" onclick={onPrev}>
			<ChevronLeft class="size-4" aria-hidden="true" />
			Précédent
		</Button>
	{:else}
		<span class="hidden sm:block"></span>
	{/if}

	{#if isLast}
		<Button type="submit" size="lg" class="rounded-full sm:min-w-56" disabled={submitting}>
			{#if submitting}
				<LoaderCircle class="size-4 animate-spin" aria-hidden="true" />
				Envoi…
			{:else}
				{submitLabel}
			{/if}
		</Button>
	{:else}
		<Button type="button" size="lg" class="rounded-full sm:min-w-56" onclick={onNext}>
			Suivant : {nextLabel}
			<ChevronRight class="size-4" aria-hidden="true" />
		</Button>
	{/if}
</div>
