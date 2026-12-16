<script lang="ts">
	import type { SuperValidated, Infer } from 'sveltekit-superforms';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { ArrowLeft, ChevronRight, Mail, Search, TriangleAlert } from '@lucide/svelte';
	import FormSOS from './FormSOS.svelte';
	import FormLostCat from './FormLostCat.svelte';
	import FormThanks from './FormThanks.svelte';
	import type { sosFormSchema } from '#lib/schemas/formShema/sosForm.ts';
	import type { lostCatFormSchema } from '#lib/schemas/formShema/lostCatForm.ts';
	import { CONTACT_EMAIL, SOS_RESPONSE_DELAY } from '#lib/constants/contact.ts';

	// La fenêtre « Faire un signalement » : d'abord aiguiller (un chat a besoin d'aide / j'ai perdu
	// mon chat / une question), puis le bon formulaire, puis « Et maintenant ? »
	interface Props {
		sosForm: SuperValidated<Infer<typeof sosFormSchema>>;
		lostCatForm: SuperValidated<Infer<typeof lostCatFormSchema>>;
		/** Fermer la fenêtre */
		onClose: () => void;
		/** Remonter en haut de la fenêtre (elle défile) à chaque écran */
		onScrollTop?: () => void;
	}

	let { sosForm, lostCatForm, onClose, onScrollTop }: Props = $props();

	type Step = 'choose' | 'sos' | 'lost' | 'sos-done' | 'lost-done';
	let step = $state<Step>('choose');
	function go(next: Step) {
		step = next;
		onScrollTop?.();
	}

	const TITLES: Record<Step, string> = {
		choose: 'Signaler un chat',
		sos: 'Un chat a besoin d’aide',
		lost: 'J’ai perdu mon chat',
		'sos-done': 'Signalement envoyé',
		'lost-done': 'Message envoyé'
	};
</script>

<!-- Le titre de la fenêtre : affiché sur les écrans de choix et de formulaire ; lu par le
     lecteur d'écran partout (l'écran de remerciement a son propre titre) -->
<Dialog.Header class={step.endsWith('done') ? 'sr-only' : ''}>
	{#if step === 'sos' || step === 'lost'}
		<button
			type="button"
			onclick={() => go('choose')}
			class="-ml-1 inline-flex w-fit items-center gap-1 rounded px-1 text-sm text-muted-foreground hover:text-foreground"
		>
			<ArrowLeft class="size-4" aria-hidden="true" /> Retour
		</button>
	{/if}
	<Dialog.Title class="text-xl">{TITLES[step]}</Dialog.Title>
	{#if step === 'choose'}
		<Dialog.Description>
			Les Pattounes du Cœur interviennent à Montpellier et alentours. Nous vous répondons sous
			{SOS_RESPONSE_DELAY}.
		</Dialog.Description>
	{/if}
</Dialog.Header>

{#if step === 'choose'}
	<div class="grid gap-2" role="group" aria-label="Quelle est votre situation ?">
		<p class="text-sm font-medium">Quelle est votre situation ?</p>
		<button
			type="button"
			onclick={() => go('sos')}
			class="flex items-start gap-3 rounded-xl border border-primary/40 p-4 text-left transition-colors hover:bg-primary/5"
		>
			<TriangleAlert class="mt-0.5 size-5 shrink-0 text-primary-text" aria-hidden="true" />
			<span class="flex-1">
				<span class="block font-semibold">Un chat a besoin d'aide</span>
				<span class="block text-sm text-muted-foreground">
					Chat blessé, en danger, abandonné, chatons trouvés, chats errants…
				</span>
			</span>
			<ChevronRight class="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
		</button>
		<button
			type="button"
			onclick={() => go('lost')}
			class="flex items-start gap-3 rounded-xl border border-border p-4 text-left transition-colors hover:bg-muted"
		>
			<Search class="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
			<span class="flex-1">
				<span class="block font-semibold">J'ai perdu mon chat</span>
				<span class="block text-sm text-muted-foreground">
					Prévenez-nous : nous vous dirons aussi comment diffuser un avis de recherche.
				</span>
			</span>
			<ChevronRight class="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
		</button>
		<!-- eslint-disable svelte/no-navigation-without-resolve -- lien mailto, pas une route -->
		<a
			href="mailto:{CONTACT_EMAIL}"
			class="flex items-start gap-3 rounded-xl border border-border p-4 text-left transition-colors hover:bg-muted"
		>
			<Mail class="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
			<span class="flex-1">
				<span class="block font-semibold">J'ai une question</span>
				<span class="block text-sm text-muted-foreground">
					Soins, stérilisation, conseils… écrivez-nous :
					<span class="break-all text-primary-text">{CONTACT_EMAIL}</span>
				</span>
			</span>
		</a>
		<!-- eslint-enable svelte/no-navigation-without-resolve -->
	</div>
{:else if step === 'sos'}
	<FormSOS data={sosForm} onSuccess={() => go('sos-done')} />
{:else if step === 'lost'}
	<FormLostCat data={lostCatForm} onSuccess={() => go('lost-done')} />
{:else}
	<FormThanks
		kind={step === 'sos-done' ? 'SOS' : 'LOST_CAT'}
		{onClose}
		onAgain={() => go('choose')}
		againLabel={step === 'sos-done' ? 'Faire un autre signalement' : 'Revenir au choix'}
	/>
{/if}
