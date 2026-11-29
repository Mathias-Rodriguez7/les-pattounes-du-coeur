import { formatDateNum } from '#lib/utils/date.ts';
import { districtLabel } from '#lib/utils/districts.ts';

// L'affichage d'un SOS, partagé par la page, le panneau, la carte et le serveur :
// son titre, ses personnes qui signalent, et la distance entre deux SOS (SOS proches).

type Place = {
	title?: string | null;
	address?: string | null;
	city?: string | null;
	district?: string | null;
	reportedAt: Date | string;
};

/** Le titre automatique : l'adresse (« Rue de la Loge, Montpellier »), sinon le quartier,
 *  sinon la date */
export function autoSosTitle(sos: Place): string {
	const district = districtLabel(sos.district);
	const town = [sos.city, district && sos.city ? `(${district})` : district]
		.filter(Boolean)
		.join(' ');
	const place = [sos.address, town].filter(Boolean).join(', ');
	return place || `SOS du ${formatDateNum(new Date(sos.reportedAt))}`;
}

/** Le titre affiché : celui choisi à la main, sinon le titre automatique */
export function sosTitle(sos: Place): string {
	return sos.title?.trim() || autoSosTitle(sos);
}

/** « Inès B. », « Inès B. +1 » : la première personne qui signale, et combien d'autres */
export function reportersLabel(reporters: { firstName: string; lastName: string }[]): string {
	const [first, ...others] = reporters;
	if (!first) return '—';
	const name = `${first.firstName} ${first.lastName.charAt(0).toUpperCase()}.`.trim();
	return others.length > 0 ? `${name} +${others.length}` : name;
}

/** La distance en mètres entre deux positions GPS (formule de haversine) */
export function distanceMeters(
	a: { latitude: number; longitude: number },
	b: { latitude: number; longitude: number }
): number {
	const rad = (deg: number) => (deg * Math.PI) / 180;
	const dLat = rad(b.latitude - a.latitude);
	const dLon = rad(b.longitude - a.longitude);
	const h =
		Math.sin(dLat / 2) ** 2 +
		Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLon / 2) ** 2;
	return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
}

/** « 40 m », « 1,2 km » */
export function formatDistance(meters: number): string {
	if (meters < 1000) return `${Math.round(meters / 10) * 10} m`;
	return `${(meters / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} km`;
}

/** Deux SOS au même endroit : à moins de 200 m, ou la même adresse écrite (sans GPS) */
export const NEARBY_METERS = 200;

const fold = (text: string) =>
	text
		.normalize('NFD')
		.replace(/[̀-ͯ]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, ' ')
		.trim();

type Located = {
	address?: string | null;
	city?: string | null;
	latitude: number | null;
	longitude: number | null;
};

/** La distance entre deux SOS proches (en mètres, 0 pour la même adresse) ; null s'ils ne le sont pas */
export function nearbyDistance(a: Located, b: Located): number | null {
	if (a.latitude !== null && a.longitude !== null && b.latitude !== null && b.longitude !== null) {
		const meters = distanceMeters(
			{ latitude: a.latitude, longitude: a.longitude },
			{ latitude: b.latitude, longitude: b.longitude }
		);
		return meters <= NEARBY_METERS ? meters : null;
	}
	if (!a.address || !b.address) return null;
	const same = fold(a.address) === fold(b.address) && fold(a.city ?? '') === fold(b.city ?? '');
	return same ? 0 : null;
}
