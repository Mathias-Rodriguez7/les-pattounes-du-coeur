<script lang="ts">
	import { enhance, type SubmitFunction } from '$app/forms';
	import * as Dialog from '#lib/components/ui/dialog/index.ts';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { HandHeart, House, Send } from '@lucide/svelte';
	import { toast } from 'svelte-sonner';

	// « Lui envoyer le formulaire FA / bénévole » : dans l'en-tête d'une bénévole ou d'une FA.
	// Un e-mail part avec le lien du formulaire de candidature ; elle suit ensuite le circuit
	// classique (candidature, traitement, invitation). Réservé à l'admin (relu par le serveur).
	interface Props {
		profilId: string;
		/** Le formulaire envoyé : FA ou bénévole */
		kind: 'HOST' | 'VOLUNTEER';
		firstName: string;
		email: string;
	}

	let { profilId, kind, firstName, email }: Props = $props();

	const label = $derived(kind === 'HOST' ? 'formulaire FA' : 'formulaire bénévole');
	let open = $state(false);
	let sending = $state(false);

	const withToast: SubmitFunction = () => {
		sending = true;
		return async ({ result, update }) => {
			sending = false;
			if (result.type === 'success') {
				toast.success(result.data?.message as string);
				open = false;
				await update({ reset: false });
			} else if (result.type === 'failure') {
				toast.error((result.data?.error as string) ?? 'Erreur');
			}
		};
	};
</script>

<Button variant="outline" size="sm" onclick={() => (open = true)}>
	{#if kind === 'HOST'}<House class="size-4" />{:else}<HandHeart class="size-4" />{/if}
	Envoyer le {label}
</Button>

<Dialog.Root bind:open>
	<Dialog.Content size="sm">
		<Dialog.Header>
			<Dialog.Title>Envoyer le {label} ?</Dialog.Title>
			<Dialog.Description>
				{firstName} recevra par e-mail ({email}) le lien du {label}. Sa candidature arrivera ensuite
				dans Formulaires, comme toutes les autres.
			</Dialog.Description>
		</Dialog.Header>
		<form method="POST" action="?/sendApplicationForm" use:enhance={withToast}>
			<input type="hidden" name="profilId" value={profilId} />
			<input type="hidden" name="kind" value={kind} />
			<Dialog.Footer>
				<Button type="button" variant="outline" onclick={() => (open = false)}>Annuler</Button>
				<Button type="submit" disabled={sending}>
					<Send class="size-4" />
					{sending ? 'Envoi…' : 'Envoyer'}
				</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>
