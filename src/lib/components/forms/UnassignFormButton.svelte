<script lang="ts">
	import { enhance } from '$app/forms';
	import { X } from '@lucide/svelte';
	import { toast } from 'svelte-sonner';

	// La petite croix à côté de « Assigné à : … » : retirer l'assignation d'une demande
	// (elle redevient « à personne »). Même action que « Réassigner » → « Non assigné ».
	let { formId, name }: { formId: string; name: string } = $props();

	let busy = $state(false);
</script>

<form
	method="POST"
	action="?/assignVolunteer"
	class="inline-flex"
	use:enhance={() => {
		busy = true;
		return async ({ result, update }) => {
			busy = false;
			if (result.type === 'success' && result.data?.success) {
				toast.success(`${name} n'est plus assignée à cette demande`);
			} else {
				const error = result.type === 'failure' ? result.data?.error : null;
				toast.error(typeof error === 'string' ? error : 'Une erreur est survenue. Réessayez.');
			}
			await update({ reset: false });
		};
	}}
>
	<input type="hidden" name="formId" value={formId} />
	<input type="hidden" name="volunteerId" value="" />
	<button
		type="submit"
		disabled={busy}
		aria-label="Retirer l'assignation de {name}"
		title="Retirer l'assignation"
		class="inline-flex size-6 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
	>
		<X class="size-3.5" />
	</button>
</form>
