import { toast } from 'svelte-sonner';
import { goto } from '$app/navigation';
import { resolve } from '$app/paths';

// L'erreur d'une inscription (nouvelle FA, nouvelle bénévole, lien renvoyé). Le cas le plus
// fréquent : la Convention FA ou le Manuel n'a pas été déposé. On propose d'aller le déposer.
export function toastInvitationError(data: Record<string, unknown> | undefined, fallback: string) {
	const message = typeof data?.error === 'string' ? data.error : fallback;
	if (!data?.charterMissing) {
		toast.error(message);
		return;
	}
	toast.error(message, {
		duration: 10_000,
		action: { label: 'Ouvrir Documents', onClick: () => goto(resolve('dashboard/information')) }
	});
}
