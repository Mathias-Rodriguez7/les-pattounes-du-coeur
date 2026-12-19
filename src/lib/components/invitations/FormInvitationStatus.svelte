<script lang="ts">
	import { resolve } from '$app/paths';
	import { ArrowRight, Hourglass } from '@lucide/svelte';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { formatDateNum } from '#lib/utils/date.ts';

	// Dans le panneau d'une candidature FA ou bénévole (page Formulaires) : l'invitation est partie.
	// Quand, par qui, jusqu'à quand, et un lien vers la fiche du candidat (Modifier, Renvoyer,
	// Annuler s'y trouvent). La même info que l'en-tête de CandidatePanel
	interface Props {
		invitation: {
			id: string;
			kind: 'HOST' | 'VOLUNTEER';
			createdAt: Date;
			expiresAt: Date;
			createdByName: string | null;
			expired: boolean;
		};
	}

	let { invitation }: Props = $props();

	const href = $derived(
		invitation.kind === 'HOST'
			? resolve('dashboard/famille_d_accueil')
			: resolve('dashboard/benevole')
	);
	const pageLabel = $derived(
		invitation.kind === 'HOST' ? 'la page Familles d’accueil' : 'la page Bénévoles'
	);
</script>

<div
	class="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border p-3 text-sm {invitation.expired
		? 'border-red-200 bg-red-50'
		: 'border-amber-200 bg-amber-50'}"
	role="status"
>
	{#if invitation.expired}
		<Badge class="bg-red-100 text-red-800">Lien expiré</Badge>
	{:else}
		<Badge class="bg-amber-100 text-amber-800">
			<Hourglass class="size-3" aria-hidden="true" />
			En attente de validation
		</Badge>
	{/if}
	<span class="min-w-0 flex-1">
		Invitation envoyée le {formatDateNum(invitation.createdAt)}
		{#if invitation.createdByName}par {invitation.createdByName}{/if} ·
		{#if invitation.expired}
			<span class="text-red-700">
				le lien a expiré le {formatDateNum(invitation.expiresAt)} : renvoyez-en un nouveau
			</span>
		{:else}
			lien valable jusqu’au {formatDateNum(invitation.expiresAt)}
		{/if}
	</span>
	<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- resolve() + la query string -->
	<a
		href="{href}?statut=PENDING&id={invitation.id}"
		class="inline-flex items-center gap-1 font-medium text-primary-text hover:underline"
		aria-label="Voir la candidature sur {pageLabel}"
	>
		Voir sur {pageLabel}
		<ArrowRight class="size-4" aria-hidden="true" />
	</a>
</div>
