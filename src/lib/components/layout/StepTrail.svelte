<script lang="ts" module>
	export type TrailStep = {
		label: string;
		/** done : fait (vert) ; current : maintenant (rose) ; failed : en échec (rouge) ; todo : à venir */
		state: 'done' | 'current' | 'failed' | 'todo';
	};
</script>

<script lang="ts">
	import { Check, X } from '@lucide/svelte';

	// Une frise d'étapes : des pastilles reliées par un trait, vert après une étape faite.
	// Les étapes d'un SOS, d'une candidature…
	interface Props {
		steps: TrailStep[];
		/** Pour les lecteurs d'écran : « Les étapes de ce SOS » */
		label: string;
	}

	let { steps, label }: Props = $props();

	const STATE_TEXT = { done: '(fait)', current: '(maintenant)', failed: '', todo: '' };
</script>

<ol class="flex items-start" aria-label={label}>
	{#each steps as step, i (step.label)}
		<li class="relative flex min-w-0 flex-1 flex-col items-center gap-1.5 text-center">
			{#if i > 0}
				<span
					class="absolute top-3.5 right-1/2 h-0.5 w-full {steps[i - 1].state === 'done'
						? 'bg-green-600'
						: 'bg-border'}"
					aria-hidden="true"
				></span>
			{/if}
			<span
				class="relative z-10 flex size-7 items-center justify-center rounded-full text-xs font-bold {step.state ===
				'done'
					? 'bg-green-600 text-white'
					: step.state === 'current'
						? 'bg-primary text-primary-foreground'
						: step.state === 'failed'
							? 'bg-red-600 text-white'
							: 'border-2 border-border bg-card text-muted-foreground'}"
			>
				{#if step.state === 'done'}
					<Check class="size-4" aria-hidden="true" />
				{:else if step.state === 'failed'}
					<X class="size-4" aria-hidden="true" />
				{:else}
					{i + 1}
				{/if}
			</span>
			<span
				class="text-xs {step.state === 'current'
					? 'font-bold'
					: step.state === 'done'
						? 'font-semibold'
						: step.state === 'failed'
							? 'font-semibold text-red-700'
							: 'text-muted-foreground'}"
			>
				{step.label}
				<span class="sr-only">{STATE_TEXT[step.state]}</span>
			</span>
		</li>
	{/each}
</ol>
