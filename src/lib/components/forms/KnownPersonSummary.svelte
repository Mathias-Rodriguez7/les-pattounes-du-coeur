<script lang="ts">
	import { Mail, MapPin, Pencil, Phone, UserRound } from '@lucide/svelte';
	import type { KnownPerson } from '#lib/types/form.ts';

	// Ouvert depuis le lien personnel envoyé par une admin : à la place de l'étape « Vos
	// coordonnées », ce que l'association sait déjà. « Modifier » rouvre l'étape (déjà remplie).
	let { person, onEdit }: { person: KnownPerson; onEdit: () => void } = $props();

	const place = $derived(
		[person.address, [person.postalCode, person.city].filter(Boolean).join(' ')]
			.filter(Boolean)
			.join(', ')
	);
</script>

<section
	class="rounded-xl border border-border bg-muted/50 p-4 text-sm"
	aria-label="Vos coordonnées, déjà connues"
>
	<div class="mb-2 flex items-center justify-between gap-2">
		<p class="font-semibold">Vos coordonnées, déjà connues de l'association</p>
		<button
			type="button"
			onclick={onEdit}
			class="inline-flex items-center gap-1 rounded px-1 text-xs font-medium text-primary-text hover:underline"
		>
			<Pencil class="size-3.5" aria-hidden="true" /> Modifier
		</button>
	</div>
	<ul class="grid gap-1 text-muted-foreground sm:grid-cols-2">
		<li class="flex items-center gap-2">
			<UserRound class="size-4 shrink-0" aria-hidden="true" />
			<span class="truncate text-foreground">{person.firstName} {person.lastName}</span>
		</li>
		<li class="flex items-center gap-2">
			<Phone class="size-4 shrink-0" aria-hidden="true" />
			<span class="truncate">{person.phone}</span>
		</li>
		<li class="flex items-center gap-2">
			<Mail class="size-4 shrink-0" aria-hidden="true" />
			<span class="truncate">{person.email}</span>
		</li>
		<li class="flex items-center gap-2">
			<MapPin class="size-4 shrink-0" aria-hidden="true" />
			<span class="truncate">{place}</span>
		</li>
	</ul>
</section>
