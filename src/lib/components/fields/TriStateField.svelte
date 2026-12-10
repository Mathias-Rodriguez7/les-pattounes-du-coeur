<script lang="ts">
	import ChoiceChips from './ChoiceChips.svelte';

	// Oui / Non / ? (non renseigné) : pour les compatibilités d'un chat. Une case à cocher ne
	// savait dire que oui ou non, et « non coché » s'affichait « Non » (review frontend).
	// Envoie 'yes' / 'no' / 'unknown' (triStateField dans lib/schemas/fields.ts).
	interface Props {
		id: string;
		name: string;
		label: string;
		value: boolean | null;
		disabled?: boolean;
	}

	let { id, name, label, value = $bindable(), disabled = false }: Props = $props();

	type Choice = 'yes' | 'no' | 'unknown';
	const options: { value: Choice; label: string }[] = [
		{ value: 'yes', label: 'Oui' },
		{ value: 'no', label: 'Non' },
		{ value: 'unknown', label: '?' }
	];

	const choice = $derived<Choice>(value === true ? 'yes' : value === false ? 'no' : 'unknown');
</script>

<fieldset {disabled} class="contents">
	<ChoiceChips
		{id}
		{name}
		{label}
		{options}
		value={choice}
		onChange={(next) => (value = next === 'yes' ? true : next === 'no' ? false : null)}
	/>
</fieldset>
