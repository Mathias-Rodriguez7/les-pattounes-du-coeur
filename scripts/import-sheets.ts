/// <reference types="node" />
// =====================================================================
// REPRISE DES GOOGLE SHEETS : le fichier des FA (avec leurs chats) et le suivi des SOS.
//
//   npx tsx scripts/import-sheets.ts --fa <fa.csv> --sos <sos.csv>           (essai : rien n'est écrit)
//   npx tsx scripts/import-sheets.ts --fa <fa.csv> --sos <sos.csv> --apply   (écrit en base)
//
// Les CSV : dans Google Sheets, Fichier › Télécharger › Valeurs séparées par des virgules (.csv).
// Rangez-les dans prisma/data/import/ (ce dossier n'est jamais envoyé sur GitHub).
//
// Rejouable : une FA déjà présente (même email ou téléphone), un chat déjà présent (même numéro)
// et un SOS déjà présent (même date, même lieu) sont laissés tels quels.
// Le rapport (dossier import-report/) liste ce qui sera créé et les lignes à vérifier.
// Une FA sans téléphone ou sans email reçoit une coordonnée provisoire (src/lib/person/placeholderContact.ts).
// Les bénévoles des chats (« Gestionnaire ») n'ont pas encore de compte : ils sont gardés dans
// import-report/chats_benevoles_a_relier.csv, pour les relier quand les comptes existeront.
// =====================================================================

import 'dotenv/config';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import * as S from '../src/lib/import/sheets.ts';
import { outdoorFromDescription } from '../src/lib/hosts/outdoor.ts';
import {
	placeholderEmail,
	placeholderPhone,
	PLACEHOLDER_PHONE_PREFIX
} from '../src/lib/person/placeholderContact.ts';

// ---------------------------------------------------------------------
// Les arguments
// ---------------------------------------------------------------------
function arg(name: string): string | null {
	const at = process.argv.indexOf(`--${name}`);
	return at >= 0 ? (process.argv[at + 1] ?? null) : null;
}
const FA_FILE = arg('fa');
const SOS_FILE = arg('sos');
const APPLY = process.argv.includes('--apply');
const OUT = arg('out') ?? 'import-report';
const NOTE_AUTHOR = 'Reprise des Sheets';

if (!FA_FILE && !SOS_FILE) {
	console.error('Usage : npx tsx scripts/import-sheets.ts --fa <fa.csv> --sos <sos.csv> [--apply]');
	process.exit(1);
}

// ---------------------------------------------------------------------
// Le rapport
// ---------------------------------------------------------------------
type Issue = { file: string; line: number; what: string; value: string };
const issues: Issue[] = [];
const warn = (file: string, line: number, what: string, value = '') =>
	issues.push({ file, line, what, value: value.replace(/\s+/g, ' ').slice(0, 200) });

const csvCell = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
const toCsv = (rows: (string | number)[][]) => rows.map((r) => r.map(csvCell).join(',')).join('\n');

// ---------------------------------------------------------------------
// Lire un fichier : les lignes après celle des titres, avec un accès par titre
// ---------------------------------------------------------------------
type Row = { line: number; get: (title: string) => string };

async function readSheet(path: string, required: string[]): Promise<Row[]> {
	const rows = S.parseCsv(await readFile(path, 'utf8'));
	const header = S.findHeader(rows, required);
	if (!header) {
		throw new Error(`${path} : ligne des titres introuvable (il faut ${required.join(', ')})`);
	}
	const titles = rows[header.index].map(S.normalize);
	// Un titre exact d'abord (« Adresse » ≠ « Adresse mél »), sinon le début du titre
	const column = (title: string) => {
		const t = S.normalize(title);
		const exact = titles.indexOf(t);
		return exact >= 0 ? exact : titles.findIndex((cell) => cell.startsWith(t));
	};
	const cache = new Map<string, number>();
	return rows.slice(header.index + 1).map((cells, i) => ({
		line: header.index + i + 2,
		get: (title: string) => {
			if (!cache.has(title)) cache.set(title, column(title));
			const at = cache.get(title)!;
			return at >= 0 ? (cells[at] ?? '').trim() : '';
		}
	}));
}

// ---------------------------------------------------------------------
// Ce qui sera créé
// ---------------------------------------------------------------------
type HostDraft = {
	key: string;
	line: number;
	firstName: string;
	lastName: string;
	phone: string | null;
	email: string | null;
	address: string;
	city: string;
	postalCode: string;
	district: S.District | null;
	type: 'CLASSIC' | 'LONG' | 'RELAY';
	presence: string;
	homeDescription: string;
	space: number;
	outdoor: 'NONE' | 'TERRACE' | 'GARDEN';
	outsideDescription: string | null;
	car: boolean;
	hasAnimalsAtHome: boolean;
	otherAnimalsAtHome: string | null;
	heal: S.Heal;
	socialize: S.Socialize;
	babyFeeding: S.BabyFeeding;
	catAdult: number | null;
	kitten: number | null;
	additionalInformation: string;
	alsoVolunteer: boolean;
};

type CatDraft = {
	number: string;
	name: string | null;
	sex: 'MALE' | 'FEMALE' | 'UNKNOWN';
	birthDate: Date | null;
	color: string | null;
	status: 'AVAILABLE' | 'SOCIALIZE' | 'BABY' | 'FREE' | 'LONG_TERM' | 'ADOPTED' | 'DEAD';
	diedAt: Date | null;
	origin: string | null;
	notes: string[];
	managers: Set<string>;
	sosKey: string | null;
	/** Placement actuel (fichier FA, à jour) */
	hostKey: string | null;
	placementStart: Date | null;
	/** Placement passé (suivi SOS), pour un chat adopté ou décédé */
	pastHostName: string | null;
	pastStart: Date | null;
	pastEnd: Date | null;
	inFaFile: boolean;
	/** false : chat libre stérilisé sans numéro (« C2612 - Mairie Mtp ») */
	numbered: boolean;
	payer: ReturnType<typeof S.parsePayer>;
};

type SosDraft = {
	key: string;
	line: number;
	reportedAt: Date;
	status: 'CLOSED' | 'IN_PROGRESS' | 'DISMISSED' | 'NEW';
	category: S.SosCategory | null;
	reporter: {
		firstName: string;
		lastName: string;
		phone: string | null;
		email: string | null;
	} | null;
	address: string | null;
	postalCode: string | null;
	city: string | null;
	district: S.District | null;
	latitude: number | null;
	longitude: number | null;
	description: string | null;
	handledByName: string | null;
};

const hosts = new Map<string, HostDraft>();
const cats = new Map<string, CatDraft>();
const soses = new Map<string, SosDraft>();
/** Chats en FA selon le suivi SOS mais absents du fichier FA (qui a raison) */
const notInFaFile = new Set<string>();

function cat(number: string): CatDraft {
	let draft = cats.get(number);
	if (!draft) {
		draft = {
			number,
			name: null,
			sex: 'UNKNOWN',
			birthDate: null,
			color: null,
			status: 'SOCIALIZE',
			diedAt: null,
			origin: null,
			notes: [],
			managers: new Set(),
			sosKey: null,
			hostKey: null,
			placementStart: null,
			pastHostName: null,
			pastStart: null,
			pastEnd: null,
			inFaFile: false,
			numbered: true,
			payer: 'ASSO'
		};
		cats.set(number, draft);
	}
	return draft;
}

/** L'origine affichée sur la fiche : un mot court, jamais le nom de la personne */
function originOf(text: string): string | null {
	const t = S.normalize(text);
	if (t.startsWith('sos')) return 'SOS';
	if (t.startsWith('abandon')) return 'Abandon';
	if (t.startsWith('retour')) return 'Retour d’adoption';
	return null;
}

const join = (parts: [string, string][]) =>
	parts
		.filter(([, value]) => value.trim())
		.map(([label, value]) => `${label} : ${value.trim()}`)
		.join('\n');

// ---------------------------------------------------------------------
// 1. Le fichier des FA
// ---------------------------------------------------------------------
async function readFaFile(path: string) {
	const rows = await readSheet(path, ['FA', 'Téléphone', 'NUMERO CHAT']);
	let previous: HostDraft | null = null;

	for (const row of rows) {
		const nameCell = row.get('FA');
		const numbers = S.expandCatNumbers(row.get('NUMERO CHAT'));
		if (!nameCell && numbers.length === 0) continue;

		// Une ligne sans FA mais avec des chats : la suite de la FA du dessus (cellules fusionnées)
		let host: HostDraft | null = previous;
		if (nameCell) {
			const name = S.splitName(nameCell);
			const phone = S.parsePhone(row.get('Téléphone'));
			const email = S.parseEmail(row.get('Adresse mél'));
			if (!name) {
				warn('FA', row.line, 'Nom illisible', nameCell);
				continue;
			}
			const key = email ?? phone ?? S.normalize(`${name.lastName} ${name.firstName}`);

			host = hosts.get(key) ?? null;
			if (!host) {
				const commune = S.parseCommune(row.get('Commune'));
				const quartier = row.get('Quartier');
				const district =
					commune.city === 'Montpellier' || !commune.city ? S.parseDistrict(quartier) : null;
				if (quartier && !district && (commune.city ?? 'Montpellier') === 'Montpellier') {
					warn('FA', row.line, 'Quartier inconnu (à ajouter dans DISTRICT_ALIASES)', quartier);
				}
				const heal = S.parseHeal(row.get('Soins'));
				const socialize = S.parseSocialize(row.get('Socia'));
				const babyFeeding = S.parseBabyFeeding(row.get('Bib'));
				const carValue = row.get('Véh');
				const car = S.parseCar(carValue);
				const animals = row.get('Animaux au domicile');
				const ext = row.get('Ext');
				if (heal === null && row.get('Soins'))
					warn('FA', row.line, 'Soins non reconnus (mis à « non »)', row.get('Soins'));
				if (socialize === null && row.get('Socia'))
					warn('FA', row.line, 'Socia non reconnue (mise à « non »)', row.get('Socia'));
				if (babyFeeding === null && row.get('Bib'))
					warn('FA', row.line, 'Biberonnage non reconnu (mis à « non »)', row.get('Bib'));

				const address = row.get('Adresse');
				if (address.length > 100)
					warn('FA', row.line, 'Adresse trop longue (coupée à 100 caractères)', address);
				const conditions = row.get("Conditions d'accueil");
				const isoler = row.get('Possibilité isoler');

				host = {
					key,
					line: row.line,
					firstName: name.firstName.slice(0, 60),
					lastName: name.lastName.slice(0, 60),
					phone,
					email,
					address: address.slice(0, 100),
					city: (commune.city ?? 'Montpellier').slice(0, 80),
					postalCode: commune.postalCode ?? '34000',
					district,
					type: row.get('FALD') ? 'LONG' : name.tags.includes('RELAIS') ? 'RELAY' : 'CLASSIC',
					presence: (row.get('Présence au domicile') || '—').slice(0, 255),
					homeDescription:
						join([
							['Logement', conditions],
							['Pièce pour isoler', isoler]
						]) || '—',
					space: S.parseSurface(conditions),
					// « jardin » dans la colonne : un jardin ; sinon balcon ou terrasse
					outdoor: outdoorFromDescription(!!ext && S.parseYesNo(ext) !== false, ext),
					outsideDescription: ext || null,
					car: car ?? false,
					hasAnimalsAtHome: !!animals && S.parseYesNo(animals) !== false,
					otherAnimalsAtHome: animals && S.parseYesNo(animals) !== false ? animals : null,
					heal: heal ?? 'NO',
					socialize: socialize ?? 'NO',
					babyFeeding: babyFeeding ?? 'NO',
					catAdult: S.parseCount(row.get('Accueil adulte')),
					kitten: S.parseCount(row.get('Accueil chatons')),
					additionalInformation: join([
						['Repères', [name.tags.join(', '), name.remark].filter(Boolean).join(' · ')],
						['Infos', row.get('Infos sur la FA')],
						['Expérience', row.get('Expérience')],
						['Foyer', row.get('Composition du foyer')],
						['Lieu de vie', row.get('Lieu de vie')],
						['Accueil adulte', row.get('Accueil adulte')],
						['Accueil chatons', row.get('Accueil chatons')],
						['Véhicule', carValue.length > 4 ? carValue : ''],
						['Observations / congés', row.get('Observations')]
					]),
					alsoVolunteer: name.tags.includes('GESTIO')
				};
				hosts.set(key, host);
			}
		}
		if (!host) {
			warn('FA', row.line, 'Chats sans FA au-dessus', row.get('NUMERO CHAT'));
			continue;
		}
		previous = host;

		// Les chats de la ligne. Une case peut en lister plusieurs, un par ligne
		// (« C2604048 Mimoune⏎C2604049 Sanka ») : les cases Chats, Sexe et Date qui ont autant
		// de lignes sont lues ligne à ligne, les autres valent pour tous.
		for (const bad of S.badCatNumbers(row.get('NUMERO CHAT'))) {
			warn('FA', row.line, `Numéro de chat mal écrit (ignoré) : ${bad}`, row.get('NUMERO CHAT'));
		}
		if (numbers.length === 0) continue;
		const numberLines = lines(row.get('NUMERO CHAT')).filter((l) => S.expandCatNumbers(l).length);
		const sosText = row.get('Nom personne');
		numberLines.forEach((numberLine, i) => {
			const pick = (title: string) => lineOf(row.get(title), i, numberLines.length);
			const lineNumbers = S.expandCatNumbers(numberLine);
			const label = S.parseCatLabel(pick('Chats en FA'));
			// Un nom écrit à côté du numéro : « C2604048 Mimoune »
			const nameNextToNumber = numberLine
				.replace(/C\s?\d+([\s,/-]*\d{1,3}\b)*/gi, '')
				.trim()
				.split(/\s+/)[0];
			const dateText = pick('Date placement');
			const start = S.lastDate(dateText);
			if (!start) warn('FA', row.line, 'Date de placement illisible', dateText);
			const earlier = S.parseDates(dateText).slice(0, -1);
			for (const number of lineNumbers) {
				const draft = cat(number);
				draft.inFaFile = true;
				if (lineNumbers.length === 1) {
					draft.name =
						label.name ?? (/^\p{L}{2,}$/u.test(nameNextToNumber) ? nameNextToNumber : null);
					draft.color =
						label.details
							.replace(/\d+\s*(mois|ans?)\b/gi, '')
							.trim()
							.slice(0, 255) || null;
				} else if (pick('Chats en FA')) {
					draft.notes.push(`Chats en FA (même ligne) : ${pick('Chats en FA')}`);
				}
				draft.birthDate ??= label.birthDate;
				draft.sex = S.parseSex(pick('Sexe'));
				draft.origin ??= originOf(sosText);
				if (sosText) draft.notes.push(`Origine (fichier FA) : ${sosText}`);
				draft.hostKey = host.key;
				draft.placementStart = start;
				if (earlier.length) {
					draft.notes.push(
						`Placements précédents (fichier FA) : ${earlier.map((d) => d.toLocaleDateString('fr-FR')).join(', ')}`
					);
				}
				if (row.get('FALD')) draft.status = 'LONG_TERM';
				for (const m of S.parseManagers(row.get('Gestionnaire'))) draft.managers.add(m);
			}
		});
	}

	// Les FA sans téléphone ou sans email : créées avec une coordonnée provisoire (badge
	// « Coordonnées à compléter » et tâche F6 sur le site), listées ici avec leurs chats
	for (const h of hosts.values()) {
		if (h.phone && h.email) continue;
		const placed = [...cats.values()].filter((c) => c.hostKey === h.key).length;
		const missing = [!h.phone && 'téléphone', !h.email && 'email'].filter(Boolean).join(' et ');
		warn('FA', h.line, `Coordonnées à compléter : ${missing} (${placed} chat(s) chez elle)`);
	}
}

/** Les lignes non vides d'une case */
const lines = (cell: string) =>
	cell
		.split('\n')
		.map((l) => l.trim())
		.filter(Boolean);

/** La i-ème ligne d'une case quand elle a autant de lignes que la case des numéros, sinon toute la case */
function lineOf(cell: string, i: number, count: number): string {
	const all = lines(cell);
	return count > 1 && all.length === count ? all[i] : cell;
}

// ---------------------------------------------------------------------
// 2. Le suivi des SOS
// ---------------------------------------------------------------------
async function readSosFile(path: string) {
	const rows = await readSheet(path, ['NUMERO CHAT', 'STATUT SOS', 'DATE SOS']);
	for (const row of rows) {
		const numberCell = row.get('NUMERO CHAT');
		const numbers = S.expandCatNumbers(numberCell);
		// « C2612 - Mairie Mtp » : un chat libre stérilisé, sans numéro à lui
		const monthOnly = S.monthOnlyCatNumber(numberCell);
		// Sans date (« Ancien », « Suite du SOS… ») : le 1er du mois du plus ancien numéro
		const writtenDate = S.firstDate(row.get('DATE SOS'));
		const numberMonths = numbers
			.map(S.catNumberMonth)
			.filter((d): d is Date => d !== null)
			.sort((a, b) => a.getTime() - b.getTime());
		const reportedAt = writtenDate ?? numberMonths[0] ?? monthOnly;
		if (!reportedAt && numbers.length === 0 && !monthOnly && !row.get('NOM SOS')) continue;
		if (!reportedAt) {
			warn('SOS', row.line, 'Date du SOS illisible : SOS non importé', row.get('DATE SOS'));
		}
		for (const bad of S.badCatNumbers(numberCell)) {
			warn('SOS', row.line, `Numéro de chat mal écrit (ignoré) : ${bad}`, numberCell);
		}

		// Le SOS
		let sosKey: string | null = null;
		if (reportedAt) {
			const location = S.parseLocation(row.get('LOCALISATION'));
			const status = S.parseSosStatus(row.get('STATUT SOS'));
			const category = S.parseSosCategory(row.get('CATEGORIE'));
			if (!category && row.get('CATEGORIE'))
				warn('SOS', row.line, 'Catégorie non reconnue', row.get('CATEGORIE'));
			const reporterName = row.get('NOM SOS').replace(/\s+/g, ' ').trim();
			const words = reporterName.split(' ');
			const contact = row.get('CONTACT');
			sosKey = `${reportedAt.toISOString().slice(0, 10)}|${S.normalize(row.get('LOCALISATION'))}`;
			if (!soses.has(sosKey)) {
				soses.set(sosKey, {
					key: sosKey,
					line: row.line,
					reportedAt,
					status: status ?? 'IN_PROGRESS',
					category,
					reporter: reporterName
						? {
								firstName: (words.length > 1 ? words.slice(0, -1).join(' ') : reporterName).slice(
									0,
									100
								),
								lastName: (words.length > 1 ? words.at(-1)! : '').slice(0, 100),
								phone: S.parsePhone(contact),
								email: S.parseEmail(contact)
							}
						: null,
					address: location.address?.slice(0, 500) ?? null,
					postalCode: location.postalCode,
					city: location.city,
					district:
						!location.city || location.city === 'Montpellier'
							? S.parseDistrict(row.get('LOCALISATION'))
							: null,
					latitude: S.parseCoordinate(row.get('Latitude')),
					longitude: S.parseCoordinate(row.get('Longitude')),
					description:
						[
							row.get('DESCRIPTION'),
							writtenDate ? '' : '(Date absente du Sheet : déduite du numéro du chat)'
						]
							.filter(Boolean)
							.join('\n') || null,
					handledByName: row.get('GÉRÉ PAR').slice(0, 130) || null
				});
			}
		}

		// Ses chats
		const keys = [...numbers];
		if (monthOnly && numbers.length === 0) {
			// Chat libre sans numéro : une fiche par ligne, retrouvée grâce au numéro de ligne
			const key = `SANS-NUMERO-L${row.line}`;
			const draft = cat(key);
			draft.numbered = false;
			draft.payer = S.parsePayer(numberCell);
			draft.notes.push(`Numéro dans le Sheet : ${numberCell}`);
			keys.push(key);
		}
		if (keys.length === 0) continue;

		const deathText = row.get('Décès');
		const outcomeText = row.get('Adopté');
		const outcome = deathText ? 'DEAD' : S.parseOutcome(outcomeText);
		const outcomeDate = S.lastDate(deathText || outcomeText, reportedAt);
		const status = S.parseCatStatus(row.get('STATUT CHAT'));
		const faText = row.get('FA + date');
		const faDate = S.lastDate(faText, reportedAt);
		const faName = faText.replace(/\s*le\s+\d{1,2}\/\d{1,2}(\/\d{2,4})?.*$/i, '').trim();

		for (const key of keys) {
			const draft = cat(key);
			draft.sosKey ??= sosKey;
			for (const m of S.parseManagers(row.get('Gestionnaire'))) draft.managers.add(m);
			if (status && draft.status !== 'LONG_TERM') draft.status = status;

			// Le fichier FA a raison : un chat qui y est encore reste en FA, quoi que dise le suivi SOS
			if (draft.inFaFile && outcome) {
				draft.notes.push(`Selon le suivi SOS : ${deathText || outcomeText}`);
				continue;
			}

			if (outcome === 'DEAD') {
				draft.status = 'DEAD';
				draft.diedAt = outcomeDate ?? reportedAt;
				draft.notes.push(`Décès : ${deathText || outcomeText}`);
			} else if (outcome === 'ADOPTED' || outcome === 'RETURNED') {
				draft.status = 'ADOPTED';
				draft.notes.push(
					outcome === 'RETURNED' ? `Rendu à son propriétaire : ${outcomeText}` : outcomeText
				);
				draft.pastEnd = outcomeDate;
			} else if (outcome === 'LOST') {
				draft.notes.push(`Perdu : ${outcomeText}`);
			} else if (outcome === 'RELEASED') {
				draft.status = 'FREE';
				draft.notes.push(`Relâché sur place : ${outcomeText}`);
			}

			if (faText) {
				draft.notes.push(`FA (suivi SOS) : ${faText}`);
				if (!draft.inFaFile) {
					if (draft.status === 'ADOPTED' || draft.status === 'DEAD') {
						draft.pastHostName = faName;
						draft.pastStart = faDate;
					} else {
						// Le fichier FA a raison : pas de placement, la mention reste dans la note
						notInFaFile.add(key);
					}
				}
			}
		}
	}
}

// ---------------------------------------------------------------------
// 3. Écrire en base (dans une transaction : en essai, tout est annulé à la fin)
// ---------------------------------------------------------------------
class DryRun extends Error {}

const counts = {
	hosts: 0,
	hostsExisting: 0,
	hostsIncomplete: 0,
	cats: 0,
	catsExisting: 0,
	placements: 0,
	pastPlacements: 0,
	sos: 0,
	sosExisting: 0,
	sosMerged: 0,
	notes: 0
};

// ---------------------------------------------------------------------
// Les vraies dates : une fiche reprend la date d'arrivée du chat, pas le jour de l'import
// (le graphique de l'accueil et les compteurs « cette année » s'en servent)
// ---------------------------------------------------------------------
const NOW = new Date();

/** La plus ancienne date connue (une date dans le futur, erreur de saisie, est ignorée) */
function earliest(dates: (Date | null | undefined)[]): Date | null {
	const known = dates.filter((d): d is Date => !!d && d <= NOW);
	return known.length ? new Date(Math.min(...known.map((d) => d.getTime()))) : null;
}
const sameMonth = (a: Date, b: Date) =>
	a.getUTCFullYear() === b.getUTCFullYear() && a.getUTCMonth() === b.getUTCMonth();

/**
 * L'arrivée du chat dans l'asso. Le mois de son numéro fait foi (C2610… : octobre 2026) ;
 * le jour vient du SOS ou de la mise en FA quand ils tombent ce mois-là, sinon le 1er.
 * Sans numéro (chat libre) : la date du SOS.
 */
function arrivalOf(c: CatDraft): Date {
	const sos = c.sosKey ? soses.get(c.sosKey) : null;
	const exact = earliest([sos?.reportedAt, c.placementStart, c.pastStart]);
	const month = c.numbered ? S.catNumberMonth(c.number) : null;
	if (month) return exact && sameMonth(exact, month) ? exact : month;
	return exact ?? NOW;
}

/** Sa dernière modification : le jour de son adoption ou de son décès (« adoptés cette année ») */
function lastChangeOf(c: CatDraft, arrival: Date): Date {
	const end = c.status === 'ADOPTED' ? c.pastEnd : c.status === 'DEAD' ? c.diedAt : null;
	return end && end > arrival && end <= NOW ? end : arrival;
}

/** Depuis quand une FA accueille : sa plus ancienne mise en FA connue (« FA depuis… ») */
function hostSinceDates(): Map<string, Date> {
	const keyByName = new Map(
		[...hosts.values()].map((h) => [S.normalize(`${h.lastName} ${h.firstName}`), h.key])
	);
	const since = new Map<string, Date>();
	const seen = (key: string | null | undefined, date: Date | null) => {
		const d = key ? earliest([date, since.get(key)]) : null;
		if (key && d) since.set(key, d);
	};
	for (const c of cats.values()) {
		seen(c.hostKey, c.placementStart);
		if (c.pastHostName) seen(keyByName.get(S.normalize(c.pastHostName)), c.pastStart);
	}
	return since;
}

async function write(prisma: PrismaClient) {
	await prisma.$transaction(
		async (tx) => {
			// Les FA
			const hostIds = new Map<string, string>();
			const hostIdsByName = new Map<string, string>();
			// Les téléphones provisoires continuent après ceux déjà en base (import rejoué)
			const usedPlaceholderPhones = await tx.profil.findMany({
				where: { phone: { startsWith: PLACEHOLDER_PHONE_PREFIX } },
				select: { phone: true }
			});
			let nextPlaceholderPhone =
				Math.max(0, ...usedPlaceholderPhones.map((p) => Number(p.phone.slice(4)) || 0)) + 1;
			const placeholderEmailsNow = new Set<string>();
			const hostSince = hostSinceDates();
			for (const h of hosts.values()) {
				// Un email provisoire tiré du nom : le même à chaque import, donc retrouvé si on rejoue
				let email = h.email;
				if (!email) {
					const base = placeholderEmail(`${h.lastName} ${h.firstName}`);
					email = base;
					for (let n = 2; placeholderEmailsNow.has(email); n++) {
						email = base.replace('@', `-${n}@`);
					}
					placeholderEmailsNow.add(email);
				}
				const profil = await tx.profil.findFirst({
					where: { OR: [{ email }, ...(h.phone ? [{ phone: h.phone }] : [])] },
					include: { host: true }
				});
				if (profil?.host) {
					counts.hostsExisting++;
					hostIds.set(h.key, profil.host.id);
					hostIdsByName.set(S.normalize(`${h.lastName} ${h.firstName}`), profil.host.id);
					continue;
				}
				const hostData = {
					type: h.type,
					actif: 'ACTIVE' as const,
					catAdult: h.catAdult,
					kitten: h.kitten,
					additionalInformation: h.additionalInformation || null,
					hasAnimalsAtHome: h.hasAnimalsAtHome,
					otherAnimalsAtHome: h.otherAnimalsAtHome,
					space: h.space,
					homeDescription: h.homeDescription,
					presence: h.presence,
					outdoor: h.outdoor,
					outsideDescription: h.outsideDescription,
					isStockFeed: false,
					heal: h.heal,
					socialize: h.socialize,
					car: h.car,
					babyFeeding: h.babyFeeding,
					// Sans chat daté, la FA garde le jour de l'import
					...(hostSince.has(h.key) && {
						createdAt: hostSince.get(h.key),
						updatedAt: hostSince.get(h.key)
					})
				};
				const created = profil
					? await tx.host.create({ data: { ...hostData, profilId: profil.id } })
					: await tx.host.create({
							data: {
								...hostData,
								profil: {
									create: {
										firstName: h.firstName,
										lastName: h.lastName,
										phone: h.phone ?? placeholderPhone(nextPlaceholderPhone++),
										email,
										address: h.address,
										city: h.city,
										postalCode: h.postalCode,
										district: h.district,
										...(hostSince.has(h.key) && {
											createdAt: hostSince.get(h.key),
											updatedAt: hostSince.get(h.key)
										})
									}
								}
							}
						});
				counts.hosts++;
				if (!h.phone || !h.email) counts.hostsIncomplete++;
				hostIds.set(h.key, created.id);
				hostIdsByName.set(S.normalize(`${h.lastName} ${h.firstName}`), created.id);
			}

			// Les SOS
			const sosIds = new Map<string, string>();
			const sosAlreadyThere = new Set<string>();
			const sosCreatedNow = new Set<string>();
			for (const s of soses.values()) {
				const existing = await tx.sos.findFirst({
					where: { reportedAt: s.reportedAt, address: s.address }
				});
				if (existing) {
					sosIds.set(s.key, existing.id);
					// Même date et même adresse qu'un SOS créé plus haut dans ce fichier : c'est le même
					if (sosCreatedNow.has(existing.id)) {
						counts.sosMerged++;
					} else {
						counts.sosExisting++;
						sosAlreadyThere.add(s.key);
					}
					continue;
				}
				const done = s.status === 'CLOSED' || s.status === 'DISMISSED';
				const created = await tx.sos.create({
					data: {
						reportedAt: s.reportedAt,
						createdAt: s.reportedAt,
						updatedAt: s.reportedAt,
						source: 'OTHER',
						status: s.status,
						category: s.category,
						address: s.address,
						city: s.city,
						postalCode: s.postalCode,
						district: s.district,
						latitude: s.latitude,
						longitude: s.longitude,
						description: s.description,
						handledByName: s.handledByName,
						handledAt: s.status === 'NEW' ? null : s.reportedAt,
						closedAt: done ? s.reportedAt : null,
						reporters: s.reporter
							? {
									create: {
										firstName: s.reporter.firstName,
										lastName: s.reporter.lastName,
										phone: s.reporter.phone,
										email: s.reporter.email,
										source: 'OTHER',
										reportedAt: s.reportedAt
									}
								}
							: undefined
					}
				});
				counts.sos++;
				sosIds.set(s.key, created.id);
				sosCreatedNow.add(created.id);
			}

			// Les chats, leurs placements et leurs notes
			for (const c of cats.values()) {
				// Un chat sans numéro n'a rien qui l'identifie : on ne le crée qu'avec son SOS
				const already = c.numbered
					? await tx.cat.findUnique({ where: { catNumber: c.number } })
					: !c.sosKey || sosAlreadyThere.has(c.sosKey);
				if (already) {
					counts.catsExisting++;
					continue;
				}
				const sos = c.sosKey ? soses.get(c.sosKey) : null;
				const arrival = arrivalOf(c);
				const created = await tx.cat.create({
					data: {
						createdAt: arrival,
						updatedAt: lastChangeOf(c, arrival),
						catNumber: c.numbered ? c.number : null,
						name: c.name,
						sex: c.sex,
						birthDate: c.birthDate,
						color: c.color,
						status: c.status,
						diedAt: c.diedAt,
						// Adopté avant le site : la date notée dans le Sheet (le graphique la compte tant
						// que l'adoption n'est pas enregistrée). Sans date connue, rien n'est inventé
						adoptedAt: c.status === 'ADOPTED' && c.pastEnd && c.pastEnd <= NOW ? c.pastEnd : null,
						origin: c.origin,
						sosId: c.sosKey ? (sosIds.get(c.sosKey) ?? null) : null,
						freeInfo:
							c.status === 'FREE'
								? {
										create: {
											payer: c.payer,
											createdAt: arrival,
											updatedAt: arrival,
											feederName: '',
											feederContact: '',
											address: sos?.address ?? null,
											city: sos?.city ?? null,
											postalCode: sos?.postalCode ?? null,
											district: sos?.district ?? null,
											latitude: sos?.latitude ?? null,
											longitude: sos?.longitude ?? null,
											notes: sos?.description ?? null
										}
									}
								: undefined
					}
				});
				counts.cats++;

				const hostId = c.hostKey ? hostIds.get(c.hostKey) : null;
				if (hostId) {
					await tx.placement.create({
						data: {
							catId: created.id,
							hostId,
							status: 'ACTIVE',
							type: 'LONG',
							startDate: c.placementStart,
							createdAt: c.placementStart ?? arrival,
							updatedAt: c.placementStart ?? arrival
						}
					});
					counts.placements++;
				}
				const pastHostId = c.pastHostName ? hostIdsByName.get(S.normalize(c.pastHostName)) : null;
				if (pastHostId) {
					await tx.placement.create({
						data: {
							catId: created.id,
							hostId: pastHostId,
							status: 'ENDED',
							type: 'LONG',
							startDate: c.pastStart,
							endDate: c.pastEnd ?? c.diedAt,
							createdAt: c.pastStart ?? arrival,
							updatedAt: c.pastEnd ?? c.diedAt ?? c.pastStart ?? arrival
						}
					});
					counts.pastPlacements++;
				}

				const notes = [...new Set(c.notes)];
				if (notes.length) {
					await tx.catNote.create({
						data: {
							catId: created.id,
							authorName: NOTE_AUTHOR,
							body: notes.join('\n'),
							createdAt: arrival
						}
					});
					counts.notes++;
				}
			}

			if (!APPLY) throw new DryRun();
		},
		{ timeout: 10 * 60 * 1000, maxWait: 30 * 1000 }
	);
}

// ---------------------------------------------------------------------
// 4. Le rapport
// ---------------------------------------------------------------------
async function report() {
	await mkdir(OUT, { recursive: true });
	await writeFile(
		`${OUT}/a_verifier.csv`,
		toCsv([
			['Fichier', 'Ligne', 'À vérifier', 'Valeur'],
			...issues.map((i) => [i.file, i.line, i.what, i.value])
		])
	);
	const toLink = [...cats.values()].filter((c) => c.managers.size > 0);
	await writeFile(
		`${OUT}/chats_benevoles_a_relier.csv`,
		toCsv([
			['Numéro', 'Chat', 'Bénévoles (prénoms du Sheet)'],
			...toLink.map((c) => [
				c.numbered ? c.number : `(sans numéro) ${c.number}`,
				c.name ?? '',
				[...c.managers].join(' / ')
			])
		])
	);
	const alsoVolunteers = [...hosts.values()].filter((h) => h.alsoVolunteer);
	await writeFile(
		`${OUT}/fa_aussi_benevoles.csv`,
		toCsv([
			['FA', 'Email'],
			...alsoVolunteers.map((h) => [`${h.lastName} ${h.firstName}`, h.email ?? ''])
		])
	);
	const byStatus = new Map<string, number>();
	for (const c of cats.values()) byStatus.set(c.status, (byStatus.get(c.status) ?? 0) + 1);
	const summary = [
		APPLY ? '=== IMPORT EFFECTUÉ ===' : '=== ESSAI : rien n’a été écrit en base ===',
		'',
		`Lu dans les fichiers : ${hosts.size} FA, ${cats.size} chats, ${soses.size} SOS`,
		`Dont chats libres sans numéro (stérilisations mairie…) : ${[...cats.values()].filter((c) => !c.numbered).length}`,
		`Chats adoptés avec leur date d’adoption (comptés dans le graphique) : ${[...cats.values()].filter((c) => c.status === 'ADOPTED' && c.pastEnd).length} sur ${[...cats.values()].filter((c) => c.status === 'ADOPTED').length}`,
		`Chats par statut : ${[...byStatus].map(([s, n]) => `${s} ${n}`).join(', ')}`,
		'',
		`FA créées : ${counts.hosts} (déjà présentes : ${counts.hostsExisting}, dont coordonnées à compléter : ${counts.hostsIncomplete})`,
		`Chats créés : ${counts.cats} (déjà présents : ${counts.catsExisting})`,
		`Placements en cours : ${counts.placements} · placements passés : ${counts.pastPlacements}`,
		`SOS créés : ${counts.sos} (déjà présents : ${counts.sosExisting}, lignes en double fusionnées : ${counts.sosMerged})`,
		`Chats avec une note de reprise : ${counts.notes}`,
		'',
		`Chats en FA selon le suivi SOS mais absents du fichier FA (laissés sans FA) : ${notInFaFile.size}`,
		'',
		`Lignes à vérifier : ${issues.length} → ${OUT}/a_verifier.csv`,
		`Chats à relier à leurs bénévoles : ${toLink.length} → ${OUT}/chats_benevoles_a_relier.csv`,
		`FA qui sont aussi bénévoles (Gestio) : ${alsoVolunteers.length} → ${OUT}/fa_aussi_benevoles.csv`
	].join('\n');
	await writeFile(`${OUT}/rapport.txt`, summary);
	console.log(summary);
}

// ---------------------------------------------------------------------
async function main() {
	if (FA_FILE) await readFaFile(FA_FILE);
	if (SOS_FILE) await readSosFile(SOS_FILE);

	const prisma = new PrismaClient({
		adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL })
	});
	try {
		await write(prisma);
	} catch (error) {
		if (!(error instanceof DryRun)) throw error;
	} finally {
		await prisma.$disconnect();
	}
	await report();
}

main().catch((error) => {
	console.error('❌', error);
	process.exit(1);
});
