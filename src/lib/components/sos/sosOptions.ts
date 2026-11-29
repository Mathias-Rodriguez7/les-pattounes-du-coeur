import { SOS_STATUS } from '#lib/constants/sos.ts';
import { formatDistance, nearbyDistance } from '#lib/sos/display.ts';
import { formatDateNum } from '#lib/utils/date.ts';
import type { SosView } from '#lib/server/sos/queries.ts';

// Les autres SOS à proposer depuis un SOS (le lier, ou y fondre un doublon) : les plus proches
// d'abord (moins de 200 m, ou la même adresse), puis les plus récents.

export type SosChoice = { sos: SosView; distance: number | null };

export function otherSosChoices(sos: SosView, all: SosView[], keep: (other: SosView) => boolean) {
	return all
		.filter((other) => other.id !== sos.id && keep(other))
		.map((other): SosChoice => ({ sos: other, distance: nearbyDistance(sos, other) }))
		.sort((a, b) => {
			if (a.distance !== null || b.distance !== null) {
				return (a.distance ?? Infinity) - (b.distance ?? Infinity);
			}
			return new Date(b.sos.reportedAt).getTime() - new Date(a.sos.reportedAt).getTime();
		});
}

/** « Rue de la Loge · 12/11/2026 · En cours · à 40 m » */
export function choiceLabel({ sos, distance }: SosChoice): string {
	return [
		sos.displayTitle,
		formatDateNum(new Date(sos.reportedAt)),
		SOS_STATUS[sos.status].label,
		distance === null ? null : distance === 0 ? 'même adresse' : `à ${formatDistance(distance)}`
	]
		.filter(Boolean)
		.join(' · ');
}
