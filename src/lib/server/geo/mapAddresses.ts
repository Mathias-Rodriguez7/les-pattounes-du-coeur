import type { Prisma } from '@prisma/client';
import prisma from '#lib/server/prisma.ts';
import { addressLine, geocodeEverything, type GeocodeReport } from '#lib/server/geo/geocode.ts';

// =====================================================================
// Les adresses de la page Carte : bénévoles, FA (sauf arrêtées) et SOS sans position GPS.
// La page ne localise que quelques adresses nouvelles par chargement ; la nuit, la tâche
// geocodeMapAddresses les localise toutes. La page s'ouvre alors avec la carte complète.
// =====================================================================

/** Les FA visibles sur la carte : toutes, sauf celles qui ont arrêté */
export const MAP_HOSTS_WHERE = { actif: { not: 'STOP' } } satisfies Prisma.HostWhereInput;

const placeSelect = { address: true, city: true, postalCode: true } as const;

/** Localise toutes les adresses de la carte encore jamais cherchées (tâche de nuit) */
export async function geocodeMapAddresses(): Promise<GeocodeReport> {
	const [volunteers, hosts, sosList] = await Promise.all([
		prisma.volunteer.findMany({ select: { profil: { select: placeSelect } } }),
		prisma.host.findMany({ where: MAP_HOSTS_WHERE, select: { profil: { select: placeSelect } } }),
		// Un SOS avec une position GPS n'a pas besoin de son adresse
		prisma.sos.findMany({
			where: { OR: [{ latitude: null }, { longitude: null }] },
			select: placeSelect
		})
	]);

	const lines = [
		...volunteers.map((v) => addressLine(v.profil)),
		...hosts.map((h) => addressLine(h.profil)),
		...sosList.map(addressLine)
	].filter((line): line is string => !!line);

	return geocodeEverything(lines);
}
