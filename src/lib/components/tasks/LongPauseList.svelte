<script lang="ts">
	import { ChevronRight } from '@lucide/svelte';

	// Les personnes en pause depuis plus de 3 mois, sans date de fin (FA ou bénévoles) :
	// à recontacter. Un clic ouvre sa fiche (pour la repasser en « Active » si elle revient).

	interface Props {
		people: { id: string; name: string; since: Date | string }[];
		onOpen: (id: string) => void;
	}

	let { people, onOpen }: Props = $props();

	const MONTH = 30 * 24 * 60 * 60 * 1000;
	const months = (date: Date | string) =>
		`${Math.floor((Date.now() - new Date(date).getTime()) / MONTH)} mois`;
	const initials = (name: string) =>
		name
			.split(/\s+/)
			.slice(0, 2)
			.map((word) => word[0] ?? '')
			.join('')
			.toUpperCase();
</script>

<ul class="flex flex-col gap-2">
	{#each people as person (person.id)}
		<li>
			<button
				type="button"
				onclick={() => onOpen(person.id)}
				class="flex w-full items-center gap-3 rounded-r-xl border border-l-4 border-l-orange-500 bg-card px-3 py-2.5 text-left transition-colors hover:bg-muted/60"
			>
				<span
					aria-hidden="true"
					class="flex size-10 shrink-0 items-center justify-center rounded-full bg-orange-100 text-xs font-semibold text-orange-800"
				>
					{initials(person.name)}
				</span>
				<span class="min-w-0 flex-1">
					<span class="block truncate text-sm font-semibold">{person.name}</span>
					<span class="block text-xs text-muted-foreground">
						en pause depuis le {new Date(person.since).toLocaleDateString('fr-FR')} · à recontacter
					</span>
				</span>
				<span class="shrink-0 rounded-md bg-orange-100 px-1.5 text-xs font-medium text-orange-800">
					{months(person.since)}
				</span>
				<ChevronRight class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
			</button>
		</li>
	{/each}
</ul>
