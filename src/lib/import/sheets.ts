// =====================================================================
// LA REPRISE DES GOOGLE SHEETS DE L'ASSOCIATION (fichier FA, suivi des SOS)
// Ici, seulement la lecture des cases, sans base de données : testable seule (sheets.test.ts).
// Le script qui écrit en base : scripts/import-sheets.ts
//
// Les cases sont remplies à la main : chaque fonction rend null (ou une valeur par défaut)
// quand elle ne comprend pas, et le script le signale dans son rapport, plutôt que d'inventer.
// =====================================================================

import { PHONE_PATTERN } from '#lib/schemas/fields.ts';

export type District =
	| 'HOPITAUX_FACULTES'
	| 'CROIX_D_ARGENT'
	| 'PORT_MARIANNE'
	| 'CENTRE_VILLE'
	| 'CEVENNES'
	| 'PRES_D_ARENES'
	| 'MOSSON';

// ---------------------------------------------------------------------
// CSV (export « Fichier › Télécharger › CSV » de Google Sheets)
// ---------------------------------------------------------------------

/** Un CSV en lignes de cases : guillemets, virgules et retours à la ligne dans une case */
export function parseCsv(text: string): string[][] {
	const rows: string[][] = [];
	let row: string[] = [];
	let cell = '';
	let quoted = false;
	const src = text.replace(/^\uFEFF/, '');
	for (let i = 0; i < src.length; i++) {
		const ch = src[i];
		if (quoted) {
			if (ch === '"') {
				if (src[i + 1] === '"') {
					cell += '"';
					i++;
				} else quoted = false;
			} else cell += ch;
		} else if (ch === '"') quoted = true;
		else if (ch === ',') {
			row.push(cell);
			cell = '';
		} else if (ch === '\n' || ch === '\r') {
			if (ch === '\r' && src[i + 1] === '\n') i++;
			row.push(cell);
			rows.push(row);
			row = [];
			cell = '';
		} else cell += ch;
	}
	if (cell !== '' || row.length > 0) {
		row.push(cell);
		rows.push(row);
	}
	return rows;
}

/** Sans accents, en minuscules, les espaces réduits : pour comparer des mots écrits à la main */
export function normalize(value: string | null | undefined): string {
	return (value ?? '')
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.replace(/[’']/g, "'")
		.toLowerCase()
		.replace(/\s+/g, ' ')
		.trim();
}

/**
 * La ligne des titres : la première qui contient tous ces titres (en comparant sans accents).
 * Rend l'index de la ligne et, pour chaque titre, sa colonne.
 */
export function findHeader(
	rows: string[][],
	titles: string[]
): { index: number; columns: Map<string, number> } | null {
	for (let index = 0; index < Math.min(rows.length, 20); index++) {
		const cells = rows[index].map(normalize);
		const columns = new Map<string, number>();
		for (const title of titles) {
			const at = cells.findIndex((cell) => cell.startsWith(normalize(title)));
			if (at >= 0) columns.set(title, at);
		}
		if (columns.size === titles.length) return { index, columns };
	}
	return null;
}

// ---------------------------------------------------------------------
// Numéros de chats : « C2610073-74 », « C2611030-31-32-33 »
// ---------------------------------------------------------------------

/**
 * Tous les numéros d'une case. Après un numéro complet (C + 7 chiffres), les petits nombres
 * qui suivent remplacent sa fin : « C2610073-74 », « C2612009-010-011 », « C2610002-3-4 »,
 * « C2610055 et 56 », « C2610051 52 53 54 ». Un autre mot arrête la suite.
 */
export function expandCatNumbers(value: string | null | undefined): string[] {
	const numbers: string[] = [];
	const tokens = (value ?? '').toUpperCase().match(/C\s?\d+|\d+|[A-ZÀ-Ü]+/g) ?? [];
	let base: string | null = null;
	for (const token of tokens) {
		const full = token.match(/^C\s?(\d{7})$/);
		if (full) {
			base = `C${full[1]}`;
			numbers.push(base);
		} else if (base && /^\d{1,3}$/.test(token)) {
			numbers.push(base.slice(0, base.length - token.length) + token);
		} else if (token !== 'ET') {
			base = null;
		}
	}
	return [...new Set(numbers)];
}

/** Les numéros mal écrits d'une case (« C260506 », « C26211013 ») : ni 7 chiffres, ni un mois seul */
export function badCatNumbers(value: string | null | undefined): string[] {
	return [...(value ?? '').toUpperCase().matchAll(/C\s?(\d+)/g)]
		.filter((m) => m[1].length !== 7 && m[1].length !== 4)
		.map((m) => m[0]);
}

/** « C2612 - Mairie Mtp » : un chat libre sans numéro, et le mois du numéro (C AAMM) */
export function monthOnlyCatNumber(value: string | null | undefined): Date | null {
	const text = (value ?? '').toUpperCase();
	if (/C\s?\d{7}/.test(text)) return null;
	const m = text.match(/C\s?(\d{2})(\d{2})\b/);
	return m ? utcDate(2000 + Number(m[1]), Number(m[2]), 1) : null;
}

/** Le 1er du mois d'un numéro de chat : C2610073 → 01/10/2026 */
export function catNumberMonth(number: string): Date | null {
	const m = number.match(/^C(\d{2})(\d{2})/);
	return m ? utcDate(2000 + Number(m[1]), Number(m[2]), 1) : null;
}

// ---------------------------------------------------------------------
// Dates : « 24/12/2026 », « 10/12/26 », « le 13/11 » (sans année)
// ---------------------------------------------------------------------

/** Une date à minuit UTC (comme les colonnes @db.Date) */
function utcDate(year: number, month: number, day: number): Date | null {
	const date = new Date(Date.UTC(year, month - 1, day));
	return date.getUTCMonth() === month - 1 && date.getUTCDate() === day ? date : null;
}

/**
 * Toutes les dates d'une case, dans l'ordre. Une date sans année prend l'année de `after`
 * (ou la suivante, pour tomber après elle) : « le 13/11 » d'un SOS du 29/10/2026 → 13/11/2026.
 */
export function parseDates(value: string | null | undefined, after?: Date | null): Date[] {
	const dates: Date[] = [];
	for (const m of (value ?? '').matchAll(/(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/g)) {
		const day = Number(m[1]);
		const month = Number(m[2]);
		let year: number;
		if (m[3]) {
			year = Number(m[3]);
			if (year < 100) year += 2000;
		} else {
			const ref = after ?? new Date();
			year = ref.getUTCFullYear();
			const candidate = utcDate(year, month, day);
			if (after && candidate && candidate < after) year += 1;
		}
		const date = utcDate(year, month, day);
		if (date) dates.push(date);
	}
	return dates;
}

/** La dernière date d'une case (« 10/12/26 puis 27/12/26 » → le 27/12/2026) */
export function lastDate(value: string | null | undefined, after?: Date | null): Date | null {
	const dates = parseDates(value, after);
	return dates.at(-1) ?? null;
}

const MONTHS: [RegExp, number][] = [
	[/^janv/, 1],
	[/^fev/, 2],
	[/^mars/, 3],
	[/^avr/, 4],
	[/^mai$/, 5],
	[/^juin$/, 6],
	[/^juil/, 7],
	[/^aout$/, 8],
	[/^sept/, 9],
	[/^oct/, 10],
	[/^nov/, 11],
	[/^dec/, 12]
];

/**
 * La première date d'une case : « 24/12/2026 », sinon un mois écrit en lettres
 * (« Mai 2024 / Sept 2024 », « oct. 2024 », « Avril puis août 2025 » → le 1er du mois).
 * Un mois sans année nulle part dans la case est ignoré.
 */
export function firstDate(value: string | null | undefined): Date | null {
	const numeric = parseDates(value);
	if (numeric.length) return numeric[0];
	const words = normalize(value)
		.split(/[^a-z0-9]+/)
		.filter(Boolean);
	for (let i = 0; i < words.length; i++) {
		const month = MONTHS.find(([pattern]) => pattern.test(words[i]))?.[1];
		if (!month) continue;
		const year = words.slice(i + 1).find((w) => /^(19|20)\d{2}$/.test(w));
		if (year) return utcDate(Number(year), month, 1);
	}
	return null;
}

// ---------------------------------------------------------------------
// Personnes : « NOM Prénom NEW », « NOM Prénom - Gestio - Relais », « NOM Prénom NEW (déjà FA) »
// ---------------------------------------------------------------------

/** Les mots que l'association ajoute après le nom d'une FA */
const NAME_TAGS: { pattern: RegExp; tag: 'NEW' | 'GESTIO' | 'RELAIS' | 'DEJA_FA' }[] = [
	{ pattern: /\(?\s*d[ée]j[àa]\s+fa\s*\)?/i, tag: 'DEJA_FA' },
	{ pattern: /\bnew\b/i, tag: 'NEW' },
	{ pattern: /\bgestio\w*/i, tag: 'GESTIO' },
	{ pattern: /\brelais\b/i, tag: 'RELAIS' }
];

export type ParsedName = {
	firstName: string;
	lastName: string;
	tags: ('NEW' | 'GESTIO' | 'RELAIS' | 'DEJA_FA')[];
	/** Ce qui suivait le nom et n'est pas un mot connu (gardé dans les infos) */
	remark: string;
};

const capitalize = (word: string) =>
	word
		.toLowerCase()
		.replace(/(^|[\s'-])(\p{L})/gu, (_, sep: string, letter: string) => sep + letter.toUpperCase());

/** « NOM Prénom » : le NOM en majuscules, puis le prénom (règle de l'association) */
export function splitName(value: string | null | undefined): ParsedName | null {
	let text = (value ?? '').replace(/\s+/g, ' ').trim();
	if (!text) return null;
	const tags: ParsedName['tags'] = [];
	for (const { pattern, tag } of NAME_TAGS) {
		if (pattern.test(text)) {
			tags.push(tag);
			text = text.replace(pattern, ' ');
		}
	}
	// Ce qui vient après « - », « + », « / » ou une parenthèse : une remarque, pas le nom
	const cut = text.search(/\s[-+/(]|[()]/);
	let remark = '';
	if (cut > 0) {
		remark = text.slice(cut).replace(/^[\s\-+/()]+|[\s)]+$/g, '');
		text = text.slice(0, cut);
	}
	const words = text.split(' ').filter(Boolean);
	if (words.length === 0) return null;
	// Le NOM : les premiers mots écrits en majuscules (DE LA FONTAINE Marie) ; sinon le premier mot
	const isUpper = (w: string) => w.length > 1 && w === w.toUpperCase() && /\p{L}/u.test(w);
	let split = 0;
	while (split < words.length - 1 && isUpper(words[split])) split++;
	if (split === 0) split = 1;
	return {
		lastName: capitalize(words.slice(0, split).join(' ')),
		firstName: capitalize(words.slice(split).join(' ')),
		tags,
		remark: remark.replace(/\s+/g, ' ').trim()
	};
}

/** Un téléphone français sans séparateurs (comme le site les enregistre), ou null */
export function parsePhone(value: string | null | undefined): string | null {
	const match = (value ?? '').match(/(?:\+33\s?|0)[1-9](?:[\s.-]?\d{2}){4}/);
	if (!match) return null;
	const phone = match[0].replace(/[\s.-]/g, '');
	return PHONE_PATTERN.test(phone) ? phone : null;
}

/** Le premier email d'une case, en minuscules, ou null */
export function parseEmail(value: string | null | undefined): string | null {
	const match = (value ?? '').match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/);
	return match ? match[0].toLowerCase() : null;
}

// ---------------------------------------------------------------------
// Lieux : « 34000 Montpellier », « 34070 », « Vendargues » ; quartiers de Montpellier
// ---------------------------------------------------------------------

const MONTPELLIER_CODES = ['34000', '34070', '34080', '34090'];

/** La commune : code postal et ville (un code de Montpellier seul → Montpellier) */
export function parseCommune(value: string | null | undefined): {
	postalCode: string | null;
	city: string | null;
} {
	const text = (value ?? '').replace(/\s+/g, ' ').trim();
	const code = text.match(/\b(\d{5})\b/)?.[1] ?? null;
	let city = text.replace(/\b\d{5}\b/, '').trim() || null;
	if (!city && code && MONTPELLIER_CODES.includes(code)) city = 'Montpellier';
	return { postalCode: code, city: city ? capitalize(city) : null };
}

/**
 * Les quartiers et lieux-dits écrits dans les Sheets → les 7 quartiers du site.
 * À compléter avec l'association : un nom inconnu est signalé dans le rapport.
 */
export const DISTRICT_ALIASES: Record<string, District> = {
	hopitaux: 'HOPITAUX_FACULTES',
	facultes: 'HOPITAUX_FACULTES',
	aiguelongue: 'HOPITAUX_FACULTES',
	malbosc: 'HOPITAUX_FACULTES',
	"croix d'argent": 'CROIX_D_ARGENT',
	estanove: 'CROIX_D_ARGENT',
	lemasson: 'CROIX_D_ARGENT',
	'mas drevon': 'CROIX_D_ARGENT',
	'port marianne': 'PORT_MARIANNE',
	'port-marianne': 'PORT_MARIANNE',
	odysseum: 'PORT_MARIANNE',
	richter: 'PORT_MARIANNE',
	'jacques coeur': 'PORT_MARIANNE',
	centre: 'CENTRE_VILLE',
	ecusson: 'CENTRE_VILLE',
	'beaux-arts': 'CENTRE_VILLE',
	'beaux arts': 'CENTRE_VILLE',
	'les aubes': 'CENTRE_VILLE',
	aubes: 'CENTRE_VILLE',
	rondelet: 'CENTRE_VILLE',
	gares: 'CENTRE_VILLE',
	antigone: 'CENTRE_VILLE',
	figuerolles: 'CENTRE_VILLE',
	arceaux: 'CENTRE_VILLE',
	gambetta: 'CENTRE_VILLE',
	comedie: 'CENTRE_VILLE',
	cevennes: 'CEVENNES',
	alco: 'CEVENNES',
	celleneuve: 'CEVENNES',
	'petit bard': 'CEVENNES',
	"pres d'arenes": 'PRES_D_ARENES',
	'pres d arenes': 'PRES_D_ARENES',
	'garcia lorca': 'PRES_D_ARENES',
	'saint-martin': 'PRES_D_ARENES',
	'saint martin': 'PRES_D_ARENES',
	tournezy: 'PRES_D_ARENES',
	mosson: 'MOSSON',
	paillade: 'MOSSON',
	'hauts de massane': 'MOSSON',
	'haut de massane': 'MOSSON',
	// Ajoutés après le premier essai (à valider par l'association)
	gare: 'CENTRE_VILLE',
	observatoire: 'CENTRE_VILLE',
	'louis blanc': 'CENTRE_VILLE',
	clemenceau: 'CENTRE_VILLE',
	'albert 1er': 'CENTRE_VILLE',
	figuerolle: 'CENTRE_VILLE',
	'saint eloi': 'HOPITAUX_FACULTES',
	'saint-eloi': 'HOPITAUX_FACULTES',
	'st eloi': 'HOPITAUX_FACULTES',
	'plan des 4 seigneurs': 'HOPITAUX_FACULTES',
	'vert bois': 'HOPITAUX_FACULTES',
	occitanie: 'HOPITAUX_FACULTES',
	millenaire: 'PORT_MARIANNE',
	'rives du lez': 'PORT_MARIANNE',
	lironde: 'PORT_MARIANNE',
	pompignane: 'PORT_MARIANNE',
	ovalie: 'CROIX_D_ARGENT',
	bagatelle: 'CROIX_D_ARGENT',
	grisettes: 'CROIX_D_ARGENT',
	'petit-bard': 'CEVENNES',
	'st martin': 'PRES_D_ARENES',
	aiguerelle: 'PRES_D_ARENES',
	"pres d'arene": 'PRES_D_ARENES',
	'pont trinqua': 'PRES_D_ARENES',
	// Liste officielle des sous-quartiers (conseils de quartier de la Ville)
	boutonnet: 'CENTRE_VILLE',
	'la martelle': 'CEVENNES',
	chamberte: 'CEVENNES',
	pergola: 'CEVENNES',
	'saint-clement': 'CEVENNES',
	'saint clement': 'CEVENNES',
	'pas du loup': 'CROIX_D_ARGENT',
	lepic: 'CROIX_D_ARGENT',
	tastavin: 'CROIX_D_ARGENT',
	euromedecine: 'HOPITAUX_FACULTES',
	'saint-priest': 'HOPITAUX_FACULTES',
	'saint priest': 'HOPITAUX_FACULTES',
	'pierres vives': 'MOSSON',
	'pierres-vives': 'MOSSON',
	pierresvives: 'MOSSON',
	grammont: 'PORT_MARIANNE',
	'parc marianne': 'PORT_MARIANNE',
	'rive gauche': 'PORT_MARIANNE',
	// Arrêts de tram
	"chateau d'o": 'HOPITAUX_FACULTES',
	philippides: 'CENTRE_VILLE',
	philipides: 'CENTRE_VILLE',
	'plan cabane': 'CENTRE_VILLE',
	astruc: 'CENTRE_VILLE',
	sabine: 'CROIX_D_ARGENT',
	'cite creative': 'CROIX_D_ARGENT',
	'grand m': 'CROIX_D_ARGENT',
	'grand mail': 'MOSSON',
	mediterranee: 'PORT_MARIANNE'
};

/** Le quartier du site, d'après ce qui est écrit (premier nom connu trouvé), ou null */
export function parseDistrict(value: string | null | undefined): District | null {
	const text = normalize(value);
	if (!text) return null;
	// Les noms les plus longs d'abord : « port marianne » avant « centre »
	const aliases = Object.keys(DISTRICT_ALIASES).sort((a, b) => b.length - a.length);
	for (const alias of aliases) {
		if (text.includes(alias)) return DISTRICT_ALIASES[alias];
	}
	return null;
}

/** Une adresse écrite d'un bloc : « 5 rue …, 34830 Jacou » → rue, code postal, ville */
export function parseLocation(value: string | null | undefined): {
	address: string | null;
	postalCode: string | null;
	city: string | null;
} {
	const text = (value ?? '').replace(/\s+/g, ' ').trim();
	if (!text) return { address: null, postalCode: null, city: null };
	const withCode = text.match(/^(.*?)[,\s]*\b(\d{5})\s+([^,\d]+?)\s*$/);
	if (withCode) {
		return {
			address: withCode[1].replace(/[,\s]+$/, '') || null,
			postalCode: withCode[2],
			city: capitalize(withCode[3])
		};
	}
	// « 29 rue …, Montpellier » : la ville après la dernière virgule
	const comma = text.lastIndexOf(',');
	if (comma > 0) {
		return {
			address: text.slice(0, comma).trim() || null,
			postalCode: null,
			city: capitalize(text.slice(comma + 1).trim())
		};
	}
	return { address: text, postalCode: null, city: null };
}

/** « 43,593825 » ou « 43.593825 » → nombre, ou null */
export function parseCoordinate(value: string | null | undefined): number | null {
	const text = (value ?? '').trim().replace(',', '.');
	if (!text) return null;
	const n = Number(text);
	return Number.isFinite(n) ? n : null;
}

// ---------------------------------------------------------------------
// Les cases à réponse fixe
// ---------------------------------------------------------------------

/** Oui / non écrit à la main (« OUI (janvier) », « NON », « Je n'ai pas de véhicule… ») */
export function parseYesNo(value: string | null | undefined): boolean | null {
	const text = normalize(value);
	if (!text) return null;
	if (/^(oui|yes|x\b)/.test(text)) return true;
	if (/^(non|no\b)/.test(text) || /\b(pas de|sans|aucun)\b/.test(text)) return false;
	return null;
}

/**
 * Véhicule, souvent écrit en phrase : « Je ne suis pas véhiculée mais… » → non,
 * « Véhiculée oui mais plus pour longtemps » → oui, « J'ai un vélo électrique » → non.
 */
export function parseCar(value: string | null | undefined): boolean | null {
	const text = normalize(value);
	if (!text) return null;
	if (/^non\b|\b(pas|ne suis|sans|aucun)\b/.test(text)) return false;
	if (/vehicul|voiture|\boui\b|^x$/.test(text)) return true;
	if (/velo|trot|transport|tram|bus|pied|uber/.test(text)) return false;
	return null;
}

/** Le premier nombre d'une case (« 2 CHATONS MAX » → 2, « UN ADULTE » → 1), ou null */
export function parseCount(value: string | null | undefined): number | null {
	const text = normalize(value);
	if (!text) return null;
	const digits = text.match(/\d+/);
	if (digits) return Number(digits[0]);
	const words: Record<string, number> = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5 };
	for (const [word, n] of Object.entries(words)) {
		if (new RegExp(`\\b${word}\\b`).test(text)) return n;
	}
	return null;
}

/** La surface du logement : « Appartement 67m2 », « T3 de 70 m2 » → 67, 70 (0 si inconnue) */
export function parseSurface(value: string | null | undefined): number {
	const match = (value ?? '').match(/(\d{2,4})\s*(?:m2|m²|m\b)/i);
	return match ? Number(match[1]) : 0;
}

export type Heal = 'NO' | 'LIGHT' | 'HEAVY' | 'HEAVY_STING';
export type Socialize = 'NO' | 'FEARFUL' | 'WITHOUT_EX' | 'EXPERIENCED';
export type BabyFeeding = 'NO' | 'WITHOUT_EX' | 'EXPERIENCED' | 'RELAY';

/** Soins : « Soins légers », « NON », « lourds », « injections » / « piqûres » */
export function parseHeal(value: string | null | undefined): Heal | null {
	const text = normalize(value);
	if (!text || /^non\b/.test(text)) return text ? 'NO' : null;
	if (/injection|piqure|piqûre/.test(text)) return 'HEAVY_STING';
	if (/lourd|delicat/.test(text)) return 'HEAVY';
	if (/leger|oui/.test(text)) return 'LIGHT';
	return null;
}

/** Socia : « Craintif », « OUI - EXP », « OUI - sans EXP », « NON » */
export function parseSocialize(value: string | null | undefined): Socialize | null {
	const text = normalize(value);
	if (!text) return null;
	if (/craintif/.test(text)) return 'FEARFUL';
	if (/sans\s*exp|petite/.test(text)) return 'WITHOUT_EX';
	if (/exp/.test(text)) return 'EXPERIENCED';
	if (/^non\b/.test(text)) return 'NO';
	if (/^oui\b/.test(text)) return 'WITHOUT_EX';
	return null;
}

/** Biberonnage : même principe que la socia, et « relais » */
export function parseBabyFeeding(value: string | null | undefined): BabyFeeding | null {
	const text = normalize(value);
	if (!text) return null;
	if (/relais/.test(text)) return 'RELAY';
	if (/sans\s*exp|premiere fois/.test(text)) return 'WITHOUT_EX';
	if (/a voir|sans objet/.test(text)) return 'NO';
	if (/exp/.test(text)) return 'EXPERIENCED';
	if (/^non\b/.test(text)) return 'NO';
	if (/^oui\b/.test(text)) return 'WITHOUT_EX';
	return null;
}

// ---------------------------------------------------------------------
// Chats
// ---------------------------------------------------------------------

/** « Aldo 5 mois tigré et blanc » → nom Aldo, le reste en description, l'âge s'il est écrit */
export function parseCatLabel(
	value: string | null | undefined,
	now = new Date()
): { name: string | null; details: string; birthDate: Date | null } {
	const text = (value ?? '').replace(/\s+/g, ' ').trim();
	if (!text) return { name: null, details: '', birthDate: null };
	const [first, ...rest] = text.split(' ');
	// « 3 chatons Montserrat » : pas un nom
	const name =
		/^\p{L}/u.test(first) && !/^(chaton|chat|minou|portee)/i.test(normalize(first)) ? first : null;
	let birthDate: Date | null = null;
	const months = text.match(/(\d{1,2})\s*mois/i);
	const years = text.match(/(\d{1,2})\s*ans?\b/i);
	if (months || years) {
		const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
		if (months) date.setUTCMonth(date.getUTCMonth() - Number(months[1]));
		if (years) date.setUTCFullYear(date.getUTCFullYear() - Number(years[1]));
		birthDate = date;
	}
	return { name, details: (name ? rest.join(' ') : text).trim(), birthDate };
}

/** Le sexe : « M » / « F » (sinon inconnu) */
export function parseSex(value: string | null | undefined): 'MALE' | 'FEMALE' | 'UNKNOWN' {
	const text = normalize(value);
	if (/^(m|male|male)\b/.test(text)) return 'MALE';
	if (/^(f|femelle)\b/.test(text)) return 'FEMALE';
	return 'UNKNOWN';
}

/** STATUT CHAT du suivi SOS (décidé avec l'association) */
export function parseCatStatus(
	value: string | null | undefined
): 'AVAILABLE' | 'BABY' | 'FREE' | 'LONG_TERM' | 'DEAD' | null {
	const text = normalize(value);
	if (text.startsWith('fald')) return 'LONG_TERM';
	if (/^dece/.test(text)) return 'DEAD';
	if (text.startsWith('sociable')) return 'AVAILABLE';
	if (text.startsWith('chaton')) return 'BABY';
	if (text.startsWith('libre')) return 'FREE';
	return null;
}

/**
 * La colonne « Adopté / relâché sur place » ne dit pas toujours « adopté » :
 * « décédé le… », « euthanasié le… », « perdu depuis… », « rendu à… », « relâché… ».
 */
export function parseOutcome(
	value: string | null | undefined
): 'ADOPTED' | 'DEAD' | 'LOST' | 'RETURNED' | 'RELEASED' | null {
	const text = normalize(value);
	if (!text) return null;
	if (/adopt/.test(text)) return 'ADOPTED';
	if (/dece|euthanas|mort/.test(text)) return 'DEAD';
	if (/perdu|disparu/.test(text)) return 'LOST';
	if (/rendu|restitu|proprio|proprietaire/.test(text)) return 'RETURNED';
	if (/relach|sur place/.test(text)) return 'RELEASED';
	return 'ADOPTED';
}

/** Le payeur d'une stérilisation de chat libre, d'après « C2612 - Mairie Mtp » */
export function parsePayer(
	value: string | null | undefined
):
	| 'ASSO'
	| 'MONTPELLIER'
	| 'JUVIGNAC'
	| 'LATTES'
	| 'SAINT_CLEMENT_DE_RIVIERE'
	| 'SAINT_JEAN_DE_VEDAS'
	| 'OTHER' {
	const text = normalize(value);
	if (!/mairie/.test(text)) return 'ASSO';
	if (/\b(mtp|mpt|montpellier)\b/.test(text)) return 'MONTPELLIER';
	if (/juvignac/.test(text)) return 'JUVIGNAC';
	if (/lattes/.test(text)) return 'LATTES';
	if (/clement/.test(text)) return 'SAINT_CLEMENT_DE_RIVIERE';
	if (/vedas/.test(text)) return 'SAINT_JEAN_DE_VEDAS';
	return 'OTHER';
}

/** Les prénoms des gestionnaires : « Chaïma / Gwen / Marion », « Marion A » */
export function parseManagers(value: string | null | undefined): string[] {
	return (value ?? '')
		.split(/[/,;&+]|\bet\b/)
		.map((name) => name.replace(/\s+/g, ' ').trim())
		.filter(Boolean);
}

// ---------------------------------------------------------------------
// SOS
// ---------------------------------------------------------------------

export type SosCategory = 'GIVEN' | 'FOUND' | 'TREATED' | 'STERILIZED';

/** CATEGORIE : « Chat trouvé », « Chat à soigner »… */
export function parseSosCategory(value: string | null | undefined): SosCategory | null {
	const text = normalize(value);
	if (/trouv/.test(text)) return 'FOUND';
	if (/donn|abandon/.test(text)) return 'GIVEN';
	if (/sterilis/.test(text)) return 'STERILIZED';
	if (/soign|soin/.test(text)) return 'TREATED';
	return null;
}

/** STATUT SOS : « Traité » → clôturé ; « en cours » → en cours ; sans suite ; sinon null */
export function parseSosStatus(
	value: string | null | undefined
): 'CLOSED' | 'IN_PROGRESS' | 'DISMISSED' | 'NEW' | null {
	const text = normalize(value);
	if (/non.?trait/.test(text)) return 'DISMISSED';
	if (/trait|clos|clotur|termin/.test(text)) return 'CLOSED';
	if (/sans suite|annul|abandon/.test(text)) return 'DISMISSED';
	if (/cours/.test(text)) return 'IN_PROGRESS';
	if (/prendre|attente|nouveau/.test(text)) return 'NEW';
	return null;
}
