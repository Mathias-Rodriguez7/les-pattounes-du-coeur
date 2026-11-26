<script lang="ts">
	import { enhance, type SubmitFunction } from '$app/forms';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { Heart, HeartOff } from '@lucide/svelte';
	import { toast } from 'svelte-sonner';

	// « Réserver » / « Retirer la réservation » : dans l'en-tête de la fiche, à côté d'« Adopter ».
	// La bénévole du chat ou l'admin ; le serveur relit les droits.
	interface Props {
		catId: string;
		reserved: boolean;
	}

	let { catId, reserved }: Props = $props();

	let sending = $state(false);
	const withToast: SubmitFunction = () => {
		sending = true;
		return async ({ result, update }) => {
			sending = false;
			if (result.type === 'success') {
				toast.success(result.data?.message as string);
				await update({ reset: false });
			} else if (result.type === 'failure') {
				toast.error((result.data?.error as string) ?? 'Erreur');
			}
		};
	};
</script>

<form method="POST" action="?/reserveCat" use:enhance={withToast}>
	<input type="hidden" name="catId" value={catId} />
	<input type="hidden" name="reserved" value={reserved ? 'false' : 'true'} />
	<Button type="submit" variant="outline" disabled={sending}>
		{#if reserved}
			<HeartOff class="size-4" /> Retirer la réservation
		{:else}
			<Heart class="size-4" /> Réserver
		{/if}
	</Button>
</form>
