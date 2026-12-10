<script lang="ts">
	import { Mars, Venus, CircleQuestionMark } from '@lucide/svelte';

	type Props = {
		sex: string | null;
		class?: string;
	};

	let { sex, class: className = '' }: Props = $props();

	const sexColors: Record<string, string> = {
		MALE: 'text-blue-500',
		FEMALE: 'text-pink-500',
		UNKNOWN: 'text-muted-foreground'
	};

	const colorClass = $derived(sexColors[sex ?? 'UNKNOWN'] ?? sexColors.UNKNOWN);
	// Le mot, pour les lecteurs d'écran et au survol (le symbole seul ne disait rien : review frontend)
	const label = $derived(sex === 'MALE' ? 'Mâle' : sex === 'FEMALE' ? 'Femelle' : 'Sexe inconnu');
</script>

<span class="inline-flex" title={label}>
	{#if sex === 'MALE'}
		<Mars class="{colorClass} {className}" aria-hidden="true" />
	{:else if sex === 'FEMALE'}
		<Venus class="{colorClass} {className}" aria-hidden="true" />
	{:else}
		<CircleQuestionMark class="{colorClass} {className}" aria-hidden="true" />
	{/if}
	<span class="sr-only">{label}</span>
</span>
