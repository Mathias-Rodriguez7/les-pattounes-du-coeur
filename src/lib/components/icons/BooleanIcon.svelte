<script lang="ts">
	import Icon from '#lib/components/Icon.svelte';

	// Oui / Non / Non renseigné. L'icône seule ne disait rien à un lecteur d'écran (review frontend) :
	// le mot est dans un texte masqué, et en infobulle au survol.
	// null / undefined = « Non renseigné » (avant, souvent transformé en « Non » par un `?? false`)
	interface Props {
		value?: boolean | null;
	}

	const { value }: Props = $props();

	const label = $derived(value === true ? 'Oui' : value === false ? 'Non' : 'Non renseigné');
</script>

<div class="flex items-center justify-center" title={label}>
	{#if value === true}
		<Icon name="CircleCheck" iconClass="h-5 w-5 text-green-600" />
	{:else if value === false}
		<Icon name="CircleX" iconClass="h-5 w-5 text-red-600" />
	{:else}
		<Icon name="CircleQuestionMark" iconClass="h-5 w-5 text-muted-foreground" />
	{/if}
	<span class="sr-only">{label}</span>
</div>
