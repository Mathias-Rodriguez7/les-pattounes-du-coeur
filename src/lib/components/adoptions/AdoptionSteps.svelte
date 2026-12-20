<script lang="ts">
	import { BadgeCheck, ChevronDown, ClipboardList, Heart, House, Phone } from '@lucide/svelte';
	import { cn } from '#lib/utils.js';

	// « Comment se passe une adoption ? » (test UX, bloc « Adopter ») : le visiteur sait ce qui suit
	// son clic. Sans le montant des frais : l'association préfère en parler de vive voix.
	// Repliable : sur la liste des chats, il ne doit pas repousser les chats trop bas.
	let { open = false, class: className = '' }: { open?: boolean; class?: string } = $props();

	const STEPS = [
		{
			icon: ClipboardList,
			title: 'Vous faites votre demande',
			text: 'En ligne, pour un chat précis ou sans chat précis : on vous aide à trouver le bon.'
		},
		{
			icon: Phone,
			title: 'Une bénévole vous recontacte',
			text: 'Pour parler du chat, de votre foyer et de vos questions.'
		},
		{
			icon: Heart,
			title: 'Vous faites connaissance',
			text: 'Vous rencontrez le chat, pour vérifier que le courant passe.'
		},
		{
			icon: House,
			title: 'Vous signez, il arrive chez vous',
			text: 'Le contrat d’adoption et le certificat d’engagement, puis le chat rentre à la maison.'
		},
		{
			icon: BadgeCheck,
			title: 'Finalisation de l’adoption',
			text: 'L’association transfère l’identification du chat (I-CAD) à votre nom.'
		}
	];
</script>

<details {open} class={cn('group rounded-3xl bg-card shadow-sm', className)}>
	<summary
		class="flex cursor-pointer list-none items-center gap-3 rounded-3xl p-4 [&::-webkit-details-marker]:hidden"
	>
		<span
			class="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary-text"
		>
			<ClipboardList class="size-5" aria-hidden="true" />
		</span>
		<span class="flex-1 font-semibold">Comment se passe une adoption ?</span>
		<span class="text-sm text-muted-foreground group-open:hidden">5 étapes</span>
		<ChevronDown
			class="size-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
			aria-hidden="true"
		/>
	</summary>
	<!-- Une frise : des pastilles reliées par un pointillé sur grand écran, un parcours vertical
	     (pastilles reliées par un trait) sur téléphone -->
	<div class="relative px-4 pb-5 lg:px-6 lg:pb-6">
		<div
			aria-hidden="true"
			class="pointer-events-none absolute top-7 right-[10%] left-[10%] hidden border-t-2 border-dashed border-primary/30 lg:block"
		></div>
		<ol class="flex flex-col lg:flex-row lg:gap-2">
			{#each STEPS as step, index (step.title)}
				<li
					class="relative flex gap-4 lg:flex-1 lg:flex-col lg:items-center lg:gap-3 lg:text-center"
				>
					<div class="flex flex-col items-center">
						<span
							class="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground lg:size-14 lg:ring-6 lg:ring-card"
						>
							<step.icon class="size-5 lg:size-6" aria-hidden="true" />
						</span>
						{#if index < STEPS.length - 1}
							<span class="mt-1 w-0.5 flex-1 bg-primary/25 lg:hidden" aria-hidden="true"></span>
						{/if}
					</div>
					<div class="flex flex-col gap-1 pt-2 pb-4 lg:px-2 lg:pt-0 lg:pb-0">
						<span class="font-semibold">{step.title}</span>
						<span class="text-sm text-muted-foreground">{step.text}</span>
					</div>
				</li>
			{/each}
		</ol>
	</div>
</details>
