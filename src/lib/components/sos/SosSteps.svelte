<script lang="ts">
	import StepTrail, { type TrailStep } from '#lib/components/layout/StepTrail.svelte';
	import { Flag, MapPin, Phone, Plus, Tag } from '@lucide/svelte';
	import { enhance, type SubmitFunction } from '$app/forms';
	import { toast } from 'svelte-sonner';
	import { Button, buttonVariants } from '#lib/components/ui/button/index.ts';
	import { catDisplayName } from '#lib/utils/catHelpers.ts';
	import { formatDateNum } from '#lib/utils/date.ts';
	import type { SosView } from '#lib/server/sos/queries.ts';
	import SosDismissDialog from './SosDismissDialog.svelte';

	// Les étapes d'un SOS pris en charge (test UX, maquette B) : une frise, puis l'étape
	// « Maintenant » avec son bouton. Les étapes se cochent d'après le SOS :
	// 1. pris en charge ; 2. la catégorie choisie (après l'appel) ; 3. au moins un chat ;
	// 4. clôturé : à la main, quand tous les chats sont pris en charge (leur nombre varie).
	interface Props {
		sos: SosView;
		onCreateCat: (sos: SosView) => void;
		/** « Modifier le SOS » : pour choisir la catégorie */
		onEdit: () => void;
	}

	let { sos, onCreateCat, onEdit }: Props = $props();

	const steps = $derived([
		{ label: 'Pris en charge', done: true },
		{ label: 'Appel et catégorie', done: !!sos.category },
		{ label: 'Sur place : les chats', done: sos.cats.length > 0 },
		{ label: 'Clôturé', done: sos.status === 'CLOSED' }
	]);
	const doneCount = $derived(steps.filter((step) => step.done).length);
	// La frise : faite, maintenant (la première pas faite), ou à venir
	// L'étape en cours : la première qui n'est pas faite (aucune : clôturé)
	const current = $derived(steps.findIndex((step) => !step.done));
	const trail = $derived(
		steps.map((step, i): TrailStep => ({
			label: step.label,
			state: step.done ? 'done' : i === current ? 'current' : 'todo'
		}))
	);
	const canAct = $derived(sos.canHandle && sos.status === 'IN_PROGRESS');

	const reporter = $derived(sos.reporters[0] ?? null);
	const catNames = $derived(sos.cats.map((cat) => catDisplayName(cat)).join(', '));

	const withToast: SubmitFunction = () => {
		return async ({ result, update }) => {
			if (result.type === 'success') {
				toast.success(result.data?.message as string);
				await update({ reset: false });
			} else if (result.type === 'failure') {
				toast.error((result.data?.error as string) ?? 'Erreur');
			}
		};
	};
</script>

<section
	class="grid gap-4 rounded-xl border border-border p-4"
	aria-label="Les étapes de ce SOS, {doneCount} sur {steps.length} faites"
>
	<StepTrail steps={trail} label="Les étapes de ce SOS" />

	{#if sos.status === 'CLOSED'}
		<p class="text-center text-xs text-muted-foreground">
			Clôturé{sos.closedAt ? ` le ${formatDateNum(sos.closedAt)}` : ''} · {catNames}
		</p>
	{:else if canAct && current >= 0}
		<!-- Maintenant : l'étape en cours et son bouton -->
		<div class="flex flex-wrap items-center gap-3 rounded-lg bg-primary/5 px-4 py-3">
			{#if current === 1}
				<Phone class="size-5 shrink-0 text-primary-text" aria-hidden="true" />
			{:else if current === 2}
				<MapPin class="size-5 shrink-0 text-primary-text" aria-hidden="true" />
			{:else}
				<Flag class="size-5 shrink-0 text-primary-text" aria-hidden="true" />
			{/if}
			<div class="min-w-0 flex-1 basis-60">
				<p class="text-xs font-bold text-primary-text">Maintenant</p>
				{#if current === 1}
					<p class="font-bold">Appeler la personne, choisir la catégorie</p>
					<p class="text-xs text-muted-foreground">
						{#if reporter}{reporter.firstName}
							{reporter.lastName}{reporter.phone ? ` · ${reporter.phone}` : ''}.
						{/if}Notez ce qu’elle vous dit dans le SOS, puis choisissez la catégorie (chat trouvé,
						donné…).
					</p>
				{:else if current === 2}
					<p class="font-bold">Aller sur place, créer le ou les chats</p>
					<p class="text-xs text-muted-foreground">
						Une fiche par chat, déjà liée au SOS. Un chat déjà créé ? Rattachez-le depuis sa fiche
						(carte « Signalement »).
					</p>
				{:else}
					<p class="font-bold">Tous les chats sont pris en charge ? Clôturez le SOS</p>
					<p class="text-xs text-muted-foreground">
						{sos.cats.length}
						{sos.cats.length > 1 ? 'chats' : 'chat'} : {catNames}. Un autre chat sur place ?
						Créez-le d’abord.
					</p>
				{/if}
			</div>
			<div class="flex flex-wrap gap-2">
				{#if current === 1}
					{#if reporter?.phone}
						<a
							href={`tel:${reporter.phone.replace(/[^\d+]/g, '')}`}
							class={buttonVariants({ variant: 'outline', size: 'sm' })}
						>
							<Phone class="size-4" /> Appeler
						</a>
					{/if}
					<Button size="sm" onclick={onEdit}><Tag class="size-4" /> Choisir la catégorie</Button>
				{:else if current === 2}
					<Button size="sm" onclick={() => onCreateCat(sos)}>
						<Plus class="size-4" /> Créer un chat
					</Button>
				{:else}
					<Button size="sm" variant="outline" onclick={() => onCreateCat(sos)}>
						<Plus class="size-4" /> Un autre chat
					</Button>
					<form method="POST" action="?/closeSos" use:enhance={withToast}>
						<input type="hidden" name="sosId" value={sos.id} />
						<Button type="submit" size="sm"><Flag class="size-4" /> Clôturer le SOS</Button>
					</form>
				{/if}
			</div>
		</div>
	{/if}

	{#if canAct && sos.cats.length === 0}
		<!-- Sans chat : la sortie de secours -->
		<div class="flex flex-wrap items-center gap-2 border-t border-border pt-3 text-xs">
			<span class="flex-1 text-muted-foreground">
				Pas de chat à prendre (plus de nouvelles, propriétaire retrouvé…) ?
			</span>
			<SosDismissDialog sosId={sos.id} />
		</div>
	{/if}
</section>
