import prisma from '#lib/server/prisma.ts';

// =====================================================================
// Adresse → position GPS, pour la page Carte. Le service public de géocodage de l'IGN
// (Géoplateforme, qui remplace l'API Adresse) ; chaque adresse n'est demandée qu'UNE fois,
// le résultat est gardé dans GeocodeCache (trouvée ou non).
// =====================================================================

const ENDPOINT = 'https://data.geopf.fr/geocodage/search';
/** En dessous, la réponse est trop incertaine : on préfère « introuvable » à un faux point */
const MIN_SCORE = 0.4;
/** Par chargement de page : les adresses nouvelles au-delà attendent le prochain chargement */
const MAX_NEW_PER_LOAD = 60;
/** Requêtes en même temps (le service limite le débit) */
const PARALLEL = 5;

export type Place = {
	address?: string | null;
	postalCode?: string | null;
	city?: string | null;
};
export type Position = { latitude: number; longitude: number };

/** L'adresse en une ligne : « 12 rue X, 34000 Montpellier » (null : rien d'exploitable) */
export function addressLine(place: Place): string | null {
	const town = [place.postalCode, place.city].filter(Boolean).join(' ').trim();
	if (!town) return null; // sans ville ni code postal, on ne cherche pas
	return [place.address?.trim(), town].filter(Boolean).join(', ');
}

/** La clé du cache : minuscules, sans accents, espaces simples */
export function addressKey(line: string): string {
	return line
		.normalize('NFD')
		.replace(/[̀-ͯ]/g, '')
		.toLowerCase()
		.replace(/\s+/g, ' ')
		.trim()
		.slice(0, 700);
}

async function askIgn(line: string): Promise<Position | null> {
	const url = `${ENDPOINT}?q=${encodeURIComponent(line)}&limit=1&index=address`;
	const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
	if (!response.ok) throw new Error(`Géocodage : ${response.status}`);
	const json = (await response.json()) as {
		features?: { geometry: { coordinates: [number, number] }; properties: { score: number } }[];
	};
	const best = json.features?.[0];
	if (!best || best.properties.score < MIN_SCORE) return null;
	const [longitude, latitude] = best.geometry.coordinates;
	return { latitude, longitude };
}

/** Ce qu'une recherche a donné : adresses demandées à l'IGN, et trouvées parmi elles */
export type GeocodeReport = { asked: number; found: number };

/**
 * Demande à l'IGN les adresses `keys` (jamais vues), par paquets de PARALLEL, et garde chaque
 * réponse dans le cache. `pauseMs` : une pause entre deux paquets, pour ménager le service.
 */
async function lookUp(
	keys: string[],
	byKey: Map<string, string>,
	result: Map<string, Position | null>,
	pauseMs = 0
): Promise<GeocodeReport> {
	const report: GeocodeReport = { asked: 0, found: 0 };
	for (let start = 0; start < keys.length; start += PARALLEL) {
		if (start > 0 && pauseMs > 0) await new Promise((resolve) => setTimeout(resolve, pauseMs));
		await Promise.all(
			keys.slice(start, start + PARALLEL).map(async (key) => {
				try {
					const position = await askIgn(byKey.get(key) ?? key);
					result.set(key, position);
					report.asked++;
					if (position) report.found++;
					await prisma.geocodeCache.upsert({
						where: { address: key },
						create: { address: key, found: !!position, ...position },
						update: { found: !!position, ...position }
					});
				} catch (error) {
					// Service indisponible : on réessaiera plus tard (rien n'est gardé)
					console.error('Géocodage impossible :', error);
				}
			})
		);
	}
	return report;
}

/** Les adresses (lignes de addressLine) déjà connues du cache : clé → position (null : introuvable) */
async function cachedPositions(keys: string[]): Promise<Map<string, Position | null>> {
	const result = new Map<string, Position | null>();
	if (keys.length === 0) return result;
	const cached = await prisma.geocodeCache.findMany({ where: { address: { in: keys } } });
	for (const row of cached) {
		result.set(
			row.address,
			row.found && row.latitude !== null && row.longitude !== null
				? { latitude: row.latitude, longitude: row.longitude }
				: null
		);
	}
	return result;
}

/**
 * Les positions d'une liste d'adresses (lignes de addressLine). Renvoie une Map clé → position
 * (null : introuvable). Les adresses jamais vues sont demandées à l'IGN puis gardées, au plus
 * MAX_NEW_PER_LOAD par appel (la page reste rapide) ; les autres attendent la nuit
 * (geocodeEverything). En cas de panne du service, elles restent sans position cette fois-ci.
 */
export async function geocodeAll(lines: string[]): Promise<Map<string, Position | null>> {
	const byKey = new Map(lines.map((line) => [addressKey(line), line]));
	const keys = [...byKey.keys()];
	const result = await cachedPositions(keys);
	const missing = keys.filter((key) => !result.has(key)).slice(0, MAX_NEW_PER_LOAD);
	await lookUp(missing, byKey, result);
	return result;
}

/**
 * Pour la tâche de nuit : TOUTES les adresses jamais vues sont demandées à l'IGN (sans limite,
 * avec une petite pause entre les paquets). La page Carte n'a ensuite plus rien à chercher.
 */
export async function geocodeEverything(lines: string[]): Promise<GeocodeReport> {
	const byKey = new Map(lines.map((line) => [addressKey(line), line]));
	const keys = [...byKey.keys()];
	const result = await cachedPositions(keys);
	const missing = keys.filter((key) => !result.has(key));
	return lookUp(missing, byKey, result, 300);
}
