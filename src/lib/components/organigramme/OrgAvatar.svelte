<script lang="ts">
	import type { OrgPerson } from '#lib/organigramme/build.ts';
	import { poleColor } from '#lib/constants/organigramme.ts';

	// Une personne en pastille ronde (initiales), cerclée de la couleur du pôle pour se détacher
	// quand les pastilles se chevauchent. Un clic ouvre sa fiche.
	interface Props {
		person: OrgPerson;
		/** La couleur du pôle où on l'affiche (sinon celle de son premier pôle, sinon gris) */
		color?: string | null;
		size?: 'sm' | 'md' | 'lg';
		/** Recherche en cours : estompée si elle ne correspond pas */
		dimmed?: boolean;
		onPick: (person: OrgPerson) => void;
	}

	let { person, color, size = 'md', dimmed = false, onPick }: Props = $props();

	const tone = $derived(poleColor(color === undefined ? person.color : color));
	const sizes = {
		sm: 'size-8 text-[11px] ring-[1.5px]',
		md: 'size-10 text-xs ring-2',
		lg: 'size-16 text-lg ring-2'
	};
</script>

<button
	type="button"
	title={person.name}
	aria-label="{person.name} : voir sa fiche"
	onclick={() => onPick(person)}
	class="relative inline-flex shrink-0 items-center justify-center rounded-full font-semibold transition hover:z-10 hover:scale-110 focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary {sizes[
		size
	]} {tone.dot} {dimmed ? 'opacity-25' : ''}"
>
	{person.initials}
</button>
