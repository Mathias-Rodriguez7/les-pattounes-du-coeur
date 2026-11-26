<script lang="ts">
	import SectionCard from '#lib/components/cards/SectionCard.svelte';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { Mail, Pencil, Phone, Plus, X } from '@lucide/svelte';
	import SosReporterDialog from './SosReporterDialog.svelte';
	import { SOS_SOURCE } from '#lib/constants/sos.ts';
	import { formatDateNum } from '#lib/utils/date.ts';
	import type { SosView } from '#lib/server/sos/queries.ts';
	import { enhance, type SubmitFunction } from '$app/forms';
	import { toast } from 'svelte-sonner';

	// Les personnes qui signalent un SOS (une ou plusieurs) : leur contact n'est visible que par
	// l'admin et les bénévoles qui le traitent ; ce sont elles qui en ajoutent, modifient, retirent
	let { sos }: { sos: SosView } = $props();

	const canEdit = $derived(sos.canHandle && sos.status !== 'DISMISSED');

	let dialogOpen = $state(false);
	let editing = $state<SosView['reporters'][number] | null>(null);
	function openDialog(reporter: SosView['reporters'][number] | null) {
		editing = reporter;
		dialogOpen = true;
	}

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

<SectionCard
	icon="users"
	title={sos.reporters.length > 1
		? `Les personnes qui signalent (${sos.reporters.length})`
		: 'La personne qui signale'}
	color="rose"
>
	{#snippet action()}
		{#if canEdit}
			<Button variant="ghost" size="sm" class="text-xs" onclick={() => openDialog(null)}>
				<Plus class="size-3.5" /> Ajouter
			</Button>
		{/if}
	{/snippet}

	<ul class="grid gap-3">
		{#each sos.reporters as reporter (reporter.id)}
			<li class="group flex items-start gap-2">
				<div class="min-w-0 flex-1">
					<p class="flex flex-wrap items-baseline gap-x-2">
						<span class="font-medium">{reporter.firstName} {reporter.lastName}</span>
						<span class="text-xs text-muted-foreground">
							{formatDateNum(new Date(reporter.reportedAt))} · {SOS_SOURCE[reporter.source]}
						</span>
					</p>
					{#if sos.canSeeReporter && (reporter.phone || reporter.email)}
						<div class="mt-1 grid gap-1 text-xs">
							{#if reporter.phone}
								<a
									href={`tel:${reporter.phone.replace(/[^\d+]/g, '')}`}
									class="flex items-center gap-2 text-blue-600 underline"
								>
									<Phone class="size-4" />{reporter.phone}
								</a>
							{/if}
							{#if reporter.email}
								<a
									href={`mailto:${reporter.email}`}
									class="flex items-center gap-2 break-all text-blue-600 underline"
								>
									<Mail class="size-4 shrink-0" />{reporter.email}
								</a>
							{/if}
						</div>
					{/if}
				</div>
				{#if canEdit}
					<Button
						variant="ghost"
						size="icon"
						class="size-7"
						aria-label="Modifier {reporter.firstName}"
						onclick={() => openDialog(reporter)}
					>
						<Pencil class="size-3.5" />
					</Button>
					{#if sos.reporters.length > 1}
						<form method="POST" action="?/removeSosReporter" use:enhance={withToast}>
							<input type="hidden" name="sosId" value={sos.id} />
							<input type="hidden" name="reporterId" value={reporter.id} />
							<Button
								type="submit"
								variant="ghost"
								size="icon"
								class="size-7 text-muted-foreground"
								aria-label="Retirer {reporter.firstName} du SOS"
							>
								<X class="size-3.5" />
							</Button>
						</form>
					{/if}
				{/if}
			</li>
		{/each}
	</ul>
	{#if !sos.canSeeReporter}
		<p class="mt-2 text-xs text-muted-foreground">
			Les contacts sont visibles par la bénévole qui traite ce SOS.
		</p>
	{/if}
</SectionCard>

{#if canEdit}
	<SosReporterDialog sosId={sos.id} reporter={editing} bind:open={dialogOpen} />
{/if}
