<script lang="ts">
	import type { Outdoor } from '@prisma/client';
	import ChoiceChips from './ChoiceChips.svelte';
	import { HOST_OUTDOOR } from '#lib/constants/host.ts';
	import { CAT_OUTDOOR_NEED } from '#lib/constants/cat.ts';
	import { OUTDOOR_VALUES, isOutdoor } from '#lib/hosts/outdoor.ts';

	// L'extérieur en pastilles, du plus petit au plus grand :
	// - kind="host" : celui d'une FA (Aucun · Balcon ou terrasse · Jardin) ;
	// - kind="cat" : ce dont un chat a besoin (Pas besoin · Terrasse · Jardin · ?).
	// Envoie NONE / TERRACE / GARDEN, ou 'unknown' pour « ? » (non renseigné, chat seulement :
	// outdoorNeedField dans lib/schemas/fields.ts).
	interface Props {
		id: string;
		name: string;
		label: string;
		kind: 'host' | 'cat';
		value: Outdoor | null;
		required?: boolean;
		error?: string;
		disabled?: boolean;
		/** Appelé à chaque choix (ex : effacer la description quand il n'y a plus d'extérieur) */
		onChange?: (value: Outdoor | null) => void;
		variant?: 'pills' | 'tiles' | 'segmented';
	}

	let {
		id,
		name,
		label,
		kind,
		value = $bindable(),
		required = false,
		error,
		disabled = false,
		onChange,
		variant = 'pills'
	}: Props = $props();

	type Choice = Outdoor | 'unknown';

	const options = $derived<{ value: Choice; label: string }[]>([
		...OUTDOOR_VALUES.map((outdoor) => ({
			value: outdoor,
			label: kind === 'host' ? HOST_OUTDOOR[outdoor].label : CAT_OUTDOOR_NEED[outdoor].short
		})),
		...(kind === 'cat' ? [{ value: 'unknown' as const, label: '?' }] : [])
	]);

	const choice = $derived<Choice | null>(value ?? (kind === 'cat' ? 'unknown' : null));

	function choose(next: Choice) {
		value = isOutdoor(next) ? next : null;
		onChange?.(value);
	}
</script>

<!-- Un vrai bloc (pas « contents ») : l'espacement du parent (space-y-*) s'applique -->
<fieldset {disabled}>
	<ChoiceChips
		{id}
		{name}
		{label}
		{options}
		{required}
		{error}
		{variant}
		value={choice}
		onChange={choose}
	/>
</fieldset>
