<script lang="ts">
	import { Button } from '#lib/components/ui/button/index.ts';
	import { CircleCheck, CircleQuestionMark } from '@lucide/svelte';
	import SosDismissDialog from './SosDismissDialog.svelte';
	import SosMergeDialog from './SosMergeDialog.svelte';
	import type { SosView } from '#lib/server/sos/queries.ts';
	import { enhance, type SubmitFunction } from '$app/forms';
	import { toast } from 'svelte-sonner';

	// Un SOS à valider (admin) : l'envoyer dans le pool, le refuser (sans suite, avec un motif),
	// ou le fondre dans un SOS qui existe déjà (le même chat signalé deux fois)
	interface Props {
		sos: SosView;
		allSos: SosView[];
		onMerged: (sosId: string) => void;
	}

	let { sos, allSos, onMerged }: Props = $props();

	let submitting = $state(false);
	const handleEnhance: SubmitFunction = () => {
		submitting = true;
		return async ({ result, update }) => {
			submitting = false;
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
	class="grid gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900"
	aria-label="Validation du SOS"
>
	<div class="flex items-start gap-2">
		<CircleQuestionMark class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
		<div>
			<p class="font-semibold">Ce SOS attend une validation</p>
			<p class="text-xs">
				Les bénévoles le verront une fois validé. Refusé, il passe « sans suite » avec un motif.
			</p>
		</div>
	</div>
	<div class="flex flex-wrap gap-2">
		<form method="POST" action="?/validateSos" use:enhance={handleEnhance}>
			<input type="hidden" name="sosId" value={sos.id} />
			<Button type="submit" size="sm" disabled={submitting}>
				<CircleCheck class="size-4" /> Valider · envoyer aux bénévoles
			</Button>
		</form>
		<SosDismissDialog sosId={sos.id} refuse />
		<SosMergeDialog {sos} {allSos} {onMerged} />
	</div>
</section>
