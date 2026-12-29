import type { PageServerLoad } from './$types';
import prisma from '#lib/server/prisma.ts';
import { requireAdmin } from '#lib/server/permissions/roles.ts';
import { IN_HOME_PLACEMENT } from '#lib/server/dashboard/myStats.ts';
import { addressKey, addressLine, geocodeAll, type Place } from '#lib/server/geo/geocode.ts';
import { MAP_HOSTS_WHERE } from '#lib/server/geo/mapAddresses.ts';
import { HOST_TYPES } from '#lib/constants/host.ts';
import { SOS_CATEGORY, SOS_STATUS } from '#lib/constants/sos.ts';
import { sosTitle } from '#lib/sos/display.ts';
import { DISTRICT_LABELS } from '#lib/utils/districts.ts';
import type { MapPoint } from '#lib/map/points.ts';
import { realPhone } from '#lib/person/placeholderContact.ts';

// La page Carte (admins) : les bénévoles, les FA et les SOS, placés grâce à leur adresse
// (ou la position GPS d'un SOS). Les filtres se font dans la page.

const ROLE_LABEL: Record<string, string> = {
	ADMIN: 'Admin',
	CO_ADMIN: 'Co-admin',
	MANAGER: 'Bénévole',
	COMMUNICATION: 'Communication'
};
const ACTIF_LABEL: Record<string, string> = {
	ACTIVE: 'en activité',
	BREAK: 'en pause',
	STOP: 'arrêtée'
};

const profilSelect = {
	firstName: true,
	lastName: true,
	phone: true,
	address: true,
	city: true,
	postalCode: true,
	district: true
} as const;

/** « Croix d'Argent » si on a le quartier, sinon la ville */
function placeLabel(place: Place & { district?: string | null }): string | null {
	if (place.district) {
		return DISTRICT_LABELS[place.district as keyof typeof DISTRICT_LABELS] ?? place.city ?? null;
	}
	return place.city ?? null;
}

export const load: PageServerLoad = async ({ locals }) => {
	requireAdmin(locals);

	const [volunteers, hosts, sosList] = await Promise.all([
		prisma.volunteer.findMany({
			select: { id: true, role: true, actif: true, profil: { select: profilSelect } }
		}),
		prisma.host.findMany({
			where: MAP_HOSTS_WHERE,
			select: {
				id: true,
				type: true,
				actif: true,
				isAvailable: true,
				profil: { select: profilSelect },
				_count: { select: { placements: { where: IN_HOME_PLACEMENT } } }
			}
		}),
		prisma.sos.findMany({
			select: {
				id: true,
				status: true,
				title: true,
				category: true,
				reportedAt: true,
				address: true,
				city: true,
				postalCode: true,
				district: true,
				latitude: true,
				longitude: true,
				description: true
			},
			orderBy: { reportedAt: 'desc' }
		})
	]);

	// Les adresses à placer (un SOS avec une position GPS n'en a pas besoin)
	const lines = [
		...volunteers.map((v) => addressLine(v.profil)),
		...hosts.map((h) => addressLine(h.profil)),
		...sosList.filter((s) => s.latitude === null || s.longitude === null).map(addressLine)
	].filter((line): line is string => !!line);
	const positions = await geocodeAll(lines);
	const positionOf = (place: Place) => {
		const line = addressLine(place);
		return line ? (positions.get(addressKey(line)) ?? null) : null;
	};

	const points: MapPoint[] = [
		...volunteers.map((v) => {
			const at = positionOf(v.profil);
			return {
				key: `volunteer:${v.id}`,
				layer: 'volunteer' as const,
				id: v.id,
				name: `${v.profil.firstName} ${v.profil.lastName}`,
				detail: [ROLE_LABEL[v.role] ?? v.role, v.actif ? ACTIF_LABEL[v.actif] : null]
					.filter(Boolean)
					.join(' · '),
				faded: v.actif === 'BREAK' || v.actif === 'STOP',
				phone: v.profil.phone,
				place: placeLabel(v.profil),
				fullAddress: addressLine(v.profil),
				latitude: at?.latitude ?? null,
				longitude: at?.longitude ?? null,
				role: v.role,
				actif: v.actif
			};
		}),
		...hosts.map((h) => {
			const at = positionOf(h.profil);
			const cats = h._count.placements;
			return {
				key: `host:${h.id}`,
				layer: 'host' as const,
				id: h.id,
				name: `${h.profil.firstName} ${h.profil.lastName}`,
				detail: [
					'FA',
					h.type ? HOST_TYPES[h.type].label : null,
					h.isAvailable ? 'disponible' : 'complète',
					cats > 0 ? `${cats} chat${cats > 1 ? 's' : ''}` : 'sans chat'
				]
					.filter(Boolean)
					.join(' · '),
				faded: h.actif === 'BREAK',
				phone: realPhone(h.profil.phone),
				place: placeLabel(h.profil),
				fullAddress: addressLine(h.profil),
				latitude: at?.latitude ?? null,
				longitude: at?.longitude ?? null,
				actif: h.actif,
				isAvailable: h.isAvailable,
				hostType: h.type,
				hasCat: cats > 0
			};
		}),
		...sosList.map((s) => {
			const at =
				s.latitude !== null && s.longitude !== null
					? { latitude: s.latitude, longitude: s.longitude }
					: positionOf(s);
			const date = s.reportedAt.toLocaleDateString('fr-FR', { timeZone: 'Europe/Paris' });
			return {
				key: `sos:${s.id}`,
				layer: 'sos' as const,
				id: s.id,
				name: sosTitle(s),
				detail: [
					date,
					s.category ? SOS_CATEGORY[s.category].label : null,
					SOS_STATUS[s.status].label
				]
					.filter(Boolean)
					.join(' · '),
				faded: s.status === 'CLOSED' || s.status === 'DISMISSED',
				phone: null,
				place: placeLabel(s) ?? s.address,
				fullAddress: addressLine(s) ?? s.address,
				latitude: at?.latitude ?? null,
				longitude: at?.longitude ?? null,
				status: s.status,
				category: s.category,
				date: s.reportedAt.toISOString()
			};
		})
	];

	return { points };
};
