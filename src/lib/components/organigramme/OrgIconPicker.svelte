<script lang="ts">
	import { ORG_ICONS, type OrgIconKey } from '#lib/constants/orgIcons.ts';

	// Choisir une icône dans la liste (une grille de boutons). Envoie `name` = la clé.
	interface Props {
		value: string | null;
		name?: string;
		label?: string;
	}

	let { value = $bindable(), name = 'icon', label = 'Icône' }: Props = $props();

	const keys = Object.keys(ORG_ICONS) as OrgIconKey[];
</script>

<fieldset class="grid gap-2">
	<legend class="mb-2 text-sm font-medium">{label}</legend>
	<div class="flex flex-wrap gap-1.5">
		{#each keys as key (key)}
			{@const Icon = ORG_ICONS[key].icon}
			<button
				type="button"
				title={ORG_ICONS[key].label}
				aria-label={ORG_ICONS[key].label}
				aria-pressed={value === key}
				onclick={() => (value = value === key ? null : key)}
				class="inline-flex size-9 items-center justify-center rounded-lg border transition {value ===
				key
					? 'border-primary bg-primary text-primary-foreground'
					: 'border-border text-muted-foreground hover:bg-muted hover:text-foreground'}"
			>
				<Icon class="size-4" />
			</button>
		{/each}
	</div>
	<input type="hidden" {name} value={value ?? ''} />
</fieldset>
