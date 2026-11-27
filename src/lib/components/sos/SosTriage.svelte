<script lang="ts">
	import { Badge } from '#lib/components/ui/badge/index.ts';
	import { SOS_CAT_COUNT, SOS_DANGER, SOS_SEEN_SINCE } from '#lib/constants/sos.ts';
	import type { SosView } from '#lib/server/sos/queries.ts';

	// Les réponses qui aident à trier un SOS (formulaire du site, ou saisies dans l'outil) :
	// danger immédiat, combien de chats, depuis quand, approchable. Rien : aucune réponse.
	let { sos }: { sos: Pick<SosView, 'danger' | 'catCount' | 'seenSince' | 'approachable'> } =
		$props();

	const DANGER_COLOR = {
		YES: 'bg-red-100 text-red-800',
		NO: 'bg-gray-100 text-gray-700',
		UNKNOWN: 'bg-amber-100 text-amber-800'
	} as const;
</script>

{#if sos.danger || sos.catCount || sos.seenSince || sos.approachable !== null}
	<div class="flex flex-wrap gap-1.5">
		{#if sos.danger}
			<Badge class={DANGER_COLOR[sos.danger]}>{SOS_DANGER[sos.danger]}</Badge>
		{/if}
		{#if sos.catCount}
			<Badge variant="outline">{SOS_CAT_COUNT[sos.catCount]}</Badge>
		{/if}
		{#if sos.seenSince}
			<Badge variant="outline">Vu depuis : {SOS_SEEN_SINCE[sos.seenSince].toLowerCase()}</Badge>
		{/if}
		{#if sos.approachable !== null}
			<Badge variant="outline">{sos.approachable ? 'Approchable' : 'Pas approchable'}</Badge>
		{/if}
	</div>
{/if}
