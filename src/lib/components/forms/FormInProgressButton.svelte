<script lang="ts">
	import { isAdminLevel } from '#lib/volunteers/adminRole.ts';
	import { enhance, type SubmitFunction } from '$app/forms';
	import { page } from '$app/state';
	import { Button } from '#lib/components/ui/button/index.js';
	import { LoaderCircle, PlayCircle } from '@lucide/svelte';
	import { toast } from 'svelte-sonner';

	// « Je m'en occupe » : la demande passe « en cours de traitement », visible par les autres. Pour la personne qui en a
	// la charge (ou l'admin) ; le serveur vérifie le droit. Seulement depuis « En attente »,
	// et seulement une demande assignée (une référente, ou des admins qui la suivent).
	interface Props {
		form: {
			id: string;
			status: string;
			assignedToId: string | null;
			assignees?: unknown[];
		};
		/** Le panneau sait déjà si elle peut traiter la demande (ex : bénévole du chat) */
		canManage?: boolean;
	}

	let { form, canManage }: Props = $props();

	const user = $derived(page.data.user as { id: string; role: string } | undefined);
	const allowed = $derived(
		canManage ?? (isAdminLevel(user?.role) || (!!user && form.assignedToId === user.id))
	);
	const assigned = $derived(!!form.assignedToId || (form.assignees?.length ?? 0) > 0);
	let submitting = $state(false);

	const handleEnhance: SubmitFunction = () => {
		submitting = true;
		return async ({ result, update }) => {
			submitting = false;
			if (result.type === 'success' && result.data?.success) {
				toast.success(result.data.message as string);
			} else if (result.type === 'success' || result.type === 'failure') {
				toast.error((result.data?.error as string) ?? 'Erreur');
			}
			await update({ reset: false });
		};
	};
</script>

{#if form.status === 'PENDING' && allowed && !assigned}
	<!-- Pas encore assignée : on ne peut pas commencer, on dit pourquoi -->
	<span class="flex items-center gap-1.5 text-xs text-muted-foreground">
		<PlayCircle class="size-4 opacity-50" aria-hidden="true" />
		À assigner avant de commencer
	</span>
{:else if form.status === 'PENDING' && allowed}
	<form
		method="POST"
		action="?/markFormInProgress"
		use:enhance={handleEnhance}
		class="flex flex-wrap items-center gap-x-2 gap-y-1"
	>
		<input type="hidden" name="formId" value={form.id} />
		<Button
			type="submit"
			size="sm"
			variant="outline"
			disabled={submitting}
			aria-describedby="in-progress-help-{form.id}"
		>
			{#if submitting}
				<LoaderCircle class="size-4 animate-spin" />
			{:else}
				<PlayCircle class="size-4" />
			{/if}
			Je m’en occupe
		</Button>
		<span id="in-progress-help-{form.id}" class="text-xs text-muted-foreground">
			Les autres verront que vous traitez cette demande.
		</span>
	</form>
{/if}
