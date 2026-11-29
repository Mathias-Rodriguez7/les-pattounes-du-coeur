// src/lib/components/organigramme/submit.ts
import type { SubmitFunction } from '$app/forms';
import { toast } from 'svelte-sonner';

/**
 * L'envoi d'un formulaire de l'organigramme : toast, puis rechargement des données.
 * @param busy appelé avec true au départ, false à la fin
 * @param done appelé si tout s'est bien passé (ex : fermer la fenêtre)
 */
export function orgSubmit(busy: (value: boolean) => void, done?: () => void): SubmitFunction {
	return () => {
		busy(true);
		return async ({ result, update }) => {
			busy(false);
			if (result.type === 'success') {
				toast.success((result.data?.message as string) ?? 'Enregistré');
				done?.();
				await update({ reset: false });
			} else if (result.type === 'failure') {
				toast.error((result.data?.error as string) ?? 'Erreur');
			} else {
				toast.error('Une erreur est survenue. Réessayez.');
			}
		};
	};
}
