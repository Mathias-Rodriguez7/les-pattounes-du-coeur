<script lang="ts">
	import { Button } from '#lib/components/ui/button/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import * as Popover from '#lib/components/ui/popover/index.js';
	import * as Command from '#lib/components/ui/command/index.js';
	import { Check, ChevronsUpDown } from '@lucide/svelte';
	import { cn } from '#lib/utils.ts';

	// Une liste déroulante avec recherche, pour les longues listes (un SOS parmi des dizaines).
	// Même allure que VolunteerCombobox. Envoie `name` = la valeur choisie.
	interface Props {
		id: string;
		options: { value: string; label: string }[];
		/** La valeur choisie ('' : aucune) */
		value: string;
		name: string;
		label?: string;
		placeholder?: string;
		searchPlaceholder?: string;
		empty?: string;
		class?: string;
	}

	let {
		id,
		options,
		value = $bindable(''),
		name,
		label,
		placeholder = 'Choisir…',
		searchPlaceholder = 'Rechercher…',
		empty = 'Aucun résultat.',
		class: className = ''
	}: Props = $props();

	let open = $state(false);
	const selected = $derived(options.find((option) => option.value === value));
</script>

<div class="flex flex-col gap-1.5 {className}">
	{#if label}<Label for={id}>{label}</Label>{/if}
	<Popover.Root bind:open>
		<Popover.Trigger>
			{#snippet child({ props })}
				<Button
					{...props}
					{id}
					variant="outline"
					role="combobox"
					aria-expanded={open}
					class="w-full justify-between font-normal"
				>
					<span class="truncate {selected ? '' : 'text-muted-foreground'}">
						{selected?.label ?? placeholder}
					</span>
					<ChevronsUpDown class="ml-2 size-4 shrink-0 opacity-50" />
				</Button>
			{/snippet}
		</Popover.Trigger>
		<Popover.Content class="w-(--bits-popover-anchor-width) min-w-72 p-0">
			<Command.Root>
				<Command.Input placeholder={searchPlaceholder} />
				<Command.List>
					<Command.Empty>{empty}</Command.Empty>
					<Command.Group>
						{#each options as option (option.value)}
							<!-- La recherche porte sur le libellé ; l'id garde chaque ligne unique -->
							<Command.Item
								value="{option.label} {option.value}"
								onSelect={() => {
									value = option.value;
									open = false;
								}}
							>
								<Check
									class={cn('mr-2 size-4', value === option.value ? 'opacity-100' : 'opacity-0')}
								/>
								{option.label}
							</Command.Item>
						{/each}
					</Command.Group>
				</Command.List>
			</Command.Root>
		</Popover.Content>
	</Popover.Root>
	<input type="hidden" {name} {value} />
</div>
