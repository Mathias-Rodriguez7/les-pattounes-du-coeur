import { describe, expect, it } from 'vitest';
import {
	badCatNumbers,
	catNumberMonth,
	expandCatNumbers,
	firstDate,
	monthOnlyCatNumber,
	parseCar,
	parseOutcome,
	parsePayer,
	findHeader,
	lastDate,
	parseBabyFeeding,
	parseCatLabel,
	parseCatStatus,
	parseCommune,
	parseCount,
	parseCsv,
	parseDates,
	parseDistrict,
	parseEmail,
	parseHeal,
	parseLocation,
	parseManagers,
	parsePhone,
	parseSex,
	parseSocialize,
	parseSosCategory,
	parseSosStatus,
	parseSurface,
	parseYesNo,
	splitName
} from './sheets.ts';

const iso = (d: Date | null) => d?.toISOString().slice(0, 10) ?? null;

describe('parseCsv', () => {
	it('lit les guillemets, les virgules et les retours à la ligne dans une case', () => {
		const rows = parseCsv('a,b,c\r\n"x, y","ligne 1\nligne 2","dit ""oui"""\n');
		expect(rows).toEqual([
			['a', 'b', 'c'],
			['x, y', 'ligne 1\nligne 2', 'dit "oui"']
		]);
	});
	it('trouve la ligne des titres, sans tenir compte des accents', () => {
		const rows = [[''], ['Décès', 'NUMERO CHAT', 'STATUT CHAT']];
		const header = findHeader(rows, ['deces', 'numero chat']);
		expect(header?.index).toBe(1);
		expect(header?.columns.get('numero chat')).toBe(1);
	});
});

describe('expandCatNumbers', () => {
	it('développe les numéros regroupés', () => {
		expect(expandCatNumbers('C2610073-74')).toEqual(['C2610073', 'C2610074']);
		expect(expandCatNumbers('C2611030-31-32-33')).toEqual([
			'C2611030',
			'C2611031',
			'C2611032',
			'C2611033'
		]);
		expect(expandCatNumbers('C2610068')).toEqual(['C2610068']);
		expect(expandCatNumbers('')).toEqual([]);
	});
});

describe('dates', () => {
	it('lit les années à 2 et 4 chiffres, et prend la dernière date', () => {
		expect(iso(lastDate('24/12/2026'))).toBe('2026-12-24');
		expect(iso(lastDate('10/12/26 puis 27/12/26'))).toBe('2026-12-27');
	});
	it('donne une année aux dates qui n’en ont pas, après la date du SOS', () => {
		const sos = new Date(Date.UTC(2026, 9, 29));
		expect(iso(lastDate('ROCHEZ Samira le 13/11', sos))).toBe('2026-11-13');
		expect(iso(lastDate('le 05/01', sos))).toBe('2027-01-05');
	});
	it('ignore une date impossible', () => {
		expect(parseDates('31/02/2026')).toEqual([]);
	});
});

describe('splitName', () => {
	it('NOM puis prénom, et les mots ajoutés', () => {
		expect(splitName('DUPONT Marie NEW')).toEqual({
			lastName: 'Dupont',
			firstName: 'Marie',
			tags: ['NEW'],
			remark: ''
		});
		const relais = splitName('MARTIN Julie - Gestio - Relais');
		expect(relais?.lastName).toBe('Martin');
		expect(relais?.firstName).toBe('Julie');
		expect(relais?.tags.sort()).toEqual(['GESTIO', 'RELAIS']);
		const deja = splitName('DE LA FONTAINE Anne-Sophie NEW (déjà FA)');
		expect(deja?.lastName).toBe('De La Fontaine');
		expect(deja?.firstName).toBe('Anne-Sophie');
		expect(deja?.tags.sort()).toEqual(['DEJA_FA', 'NEW']);
	});
	it('sans majuscules : le premier mot est le nom', () => {
		expect(splitName('Durand Paul')).toMatchObject({ lastName: 'Durand', firstName: 'Paul' });
	});
});

describe('contacts et lieux', () => {
	it('téléphone sans séparateurs, email en minuscules', () => {
		expect(parsePhone('06 12 34 56 78')).toBe('0612345678');
		expect(parsePhone('+33 6 12 34 56 78')).toBe('+33612345678');
		expect(parsePhone('pas de tel')).toBeNull();
		expect(parseEmail('Mail : Marie.D@Exemple.fr')).toBe('marie.d@exemple.fr');
	});
	it('la commune', () => {
		expect(parseCommune('34000 Montpellier')).toEqual({ postalCode: '34000', city: 'Montpellier' });
		expect(parseCommune('34070')).toEqual({ postalCode: '34070', city: 'Montpellier' });
		expect(parseCommune('Vendargues')).toEqual({ postalCode: null, city: 'Vendargues' });
	});
	it('les quartiers', () => {
		expect(parseDistrict('Rondelet')).toBe('CENTRE_VILLE');
		expect(parseDistrict('Port Marianne')).toBe('PORT_MARIANNE');
		expect(parseDistrict("Pres d'arènes / Garcia Lorca")).toBe('PRES_D_ARENES');
		expect(parseDistrict('Ailleurs')).toBeNull();
	});
	it('une adresse d’un bloc', () => {
		expect(parseLocation('5 rue des Lilas, 34830 Jacou')).toEqual({
			address: '5 rue des Lilas',
			postalCode: '34830',
			city: 'Jacou'
		});
		expect(parseLocation('29 rue des Roses, Montpellier')).toEqual({
			address: '29 rue des Roses',
			postalCode: null,
			city: 'Montpellier'
		});
	});
});

describe('les cases à réponse fixe', () => {
	it('oui / non', () => {
		expect(parseYesNo('OUI (janvier)')).toBe(true);
		expect(parseYesNo('NON')).toBe(false);
		expect(parseYesNo('Je n’ai pas de véhicule, j’habite en centre ville')).toBe(false);
		expect(parseYesNo('Sans véhicule proche de la clinique')).toBe(false);
		expect(parseYesNo('peut-être')).toBeNull();
	});
	it('nombres et surface', () => {
		expect(parseCount('2 CHATONS MAX')).toBe(2);
		expect(parseCount('UN ADULTE')).toBe(1);
		expect(parseSurface('Appartement 67m2')).toBe(67);
		expect(parseSurface('Apparemment T3 de 70 m2 au 5eme etage')).toBe(70);
		expect(parseSurface('maison')).toBe(0);
	});
	it('soins, socia, biberonnage', () => {
		expect(parseHeal('Soins légers')).toBe('LIGHT');
		expect(parseHeal('NON')).toBe('NO');
		expect(parseSocialize('Craintif')).toBe('FEARFUL');
		expect(parseSocialize('OUI - EXP')).toBe('EXPERIENCED');
		expect(parseSocialize('OUI - sans EXP')).toBe('WITHOUT_EX');
		expect(parseSocialize('NON')).toBe('NO');
		expect(parseBabyFeeding('NON')).toBe('NO');
	});
});

describe('chats et SOS', () => {
	const now = new Date(Date.UTC(2026, 11, 28));
	it('le nom et l’âge du chat', () => {
		const aldo = parseCatLabel('Aldo 5 mois tigré et blanc', now);
		expect(aldo.name).toBe('Aldo');
		expect(aldo.details).toBe('5 mois tigré et blanc');
		expect(iso(aldo.birthDate)).toBe('2026-07-01');
		expect(parseCatLabel('3 chatons Montserrat', now).name).toBeNull();
	});
	it('sexe, statut, gestionnaires', () => {
		expect(parseSex('F')).toBe('FEMALE');
		expect(parseSex('M')).toBe('MALE');
		expect(parseSex('')).toBe('UNKNOWN');
		expect(parseCatStatus('SOCIABLE')).toBe('AVAILABLE');
		expect(parseCatStatus('CHATON')).toBe('BABY');
		expect(parseCatStatus('LIBRE')).toBe('FREE');
		expect(parseManagers('Chaïma / Gwen / Marion')).toEqual(['Chaïma', 'Gwen', 'Marion']);
		expect(parseManagers('Marion A')).toEqual(['Marion A']);
	});
	it('catégorie et statut d’un SOS', () => {
		expect(parseSosCategory('Chat trouvé')).toBe('FOUND');
		expect(parseSosCategory('Chat à soigner')).toBe('TREATED');
		expect(parseSosStatus('Traité')).toBe('CLOSED');
		expect(parseSosStatus('En cours')).toBe('IN_PROGRESS');
	});
});

describe('les formats vus au premier essai', () => {
	it('numéros séparés par « et », des espaces ou des suffixes de 1 à 3 chiffres', () => {
		expect(expandCatNumbers('C2610055 et 56')).toEqual(['C2610055', 'C2610056']);
		expect(expandCatNumbers('C2610051 52 53 54')).toHaveLength(4);
		expect(expandCatNumbers('C2610044 et C2610045')).toEqual(['C2610044', 'C2610045']);
		expect(expandCatNumbers('C2612009-010-011')).toEqual(['C2612009', 'C2612010', 'C2612011']);
		expect(expandCatNumbers('C2610002-3-4')).toEqual(['C2610002', 'C2610003', 'C2610004']);
		expect(expandCatNumbers('C2609063 -064')).toEqual(['C2609063', 'C2609064']);
		expect(expandCatNumbers('C2608081 chaton sos 12')).toEqual(['C2608081']);
		expect(expandCatNumbers('C2604048 Mimoune\nC2604049 Sanka')).toEqual(['C2604048', 'C2604049']);
		expect(expandCatNumbers('C2610 - C2503048')).toEqual(['C2503048']);
	});
	it('numéros mal écrits et numéros de mois seuls', () => {
		expect(badCatNumbers('C260506')).toEqual(['C260506']);
		expect(badCatNumbers('C2610073-74')).toEqual([]);
		expect(iso(monthOnlyCatNumber('C2612 - Mairie Mtp'))).toBe('2026-12-01');
		expect(monthOnlyCatNumber('C2612001')).toBeNull();
		expect(iso(catNumberMonth('C2610073'))).toBe('2026-10-01');
	});
	it('dates en lettres', () => {
		expect(iso(firstDate('Mai 2024 / Sept 2024'))).toBe('2024-05-01');
		expect(iso(firstDate('oct. 2024'))).toBe('2024-10-01');
		expect(iso(firstDate('Avril puis août 2025'))).toBe('2025-04-01');
		expect(firstDate('Ancien')).toBeNull();
		expect(firstDate('Novembre')).toBeNull();
		expect(iso(firstDate('29/10/2026'))).toBe('2026-10-29');
	});
	it('véhicule écrit en phrase', () => {
		expect(parseCar('Je ne suis pas véhiculée mais je vis en centre ville')).toBe(false);
		expect(parseCar('Véhiculée oui mais plus pour longtemps')).toBe(true);
		expect(parseCar("J'ai un vélo électrique.")).toBe(false);
		expect(parseCar('Mon conjoint oui')).toBe(true);
		expect(parseCar('Transport en commun')).toBe(false);
	});
	it('soins, socia et biberonnage', () => {
		expect(parseHeal('Soins y compris délicats - sans EXP')).toBe('HEAVY');
		expect(parseSocialize('Petite socia')).toBe('WITHOUT_EX');
		expect(parseBabyFeeding('Première fois')).toBe('WITHOUT_EX');
		expect(parseBabyFeeding('Sans objet')).toBe('NO');
	});
	it('colonne Adopté, statuts et payeur', () => {
		expect(parseOutcome('adoptée le 12/03')).toBe('ADOPTED');
		expect(parseOutcome('065 adopté')).toBe('ADOPTED');
		expect(parseOutcome('euthanasié le 02/05')).toBe('DEAD');
		expect(parseOutcome('perdu depuis mars')).toBe('LOST');
		expect(parseOutcome('rendu à sa propriétaire')).toBe('RETURNED');
		expect(parseOutcome('relâché sur place')).toBe('RELEASED');
		expect(parseOutcome('')).toBeNull();
		expect(parseSosStatus("Non-traité par l'asso")).toBe('DISMISSED');
		expect(parseSosCategory('Chat à stériliser')).toBe('STERILIZED');
		expect(parseSosCategory('Donne chat')).toBe('GIVEN');
		expect(parseCatStatus('FALD')).toBe('LONG_TERM');
		expect(parseCatStatus('Décédé avant prise en charge')).toBe('DEAD');
		expect(parsePayer('C2612 - Mairie Mtp')).toBe('MONTPELLIER');
		expect(parsePayer('C2607 - Mairie St Jean de Védas')).toBe('SAINT_JEAN_DE_VEDAS');
		expect(parsePayer('C2611 - Stérilisation Brigitte')).toBe('ASSO');
		expect(parsePayer('C2607 - Mairie VLM')).toBe('OTHER');
	});
	it('les quartiers ajoutés', () => {
		expect(parseDistrict('Gare')).toBe('CENTRE_VILLE');
		expect(parseDistrict('Quartier ovalie')).toBe('CROIX_D_ARGENT');
		expect(parseDistrict('Rives du Lez')).toBe('PORT_MARIANNE');
		expect(parseDistrict('Saint-Éloi')).toBe('HOPITAUX_FACULTES');
		expect(parseDistrict("Prés d'Arène")).toBe('PRES_D_ARENES');
		expect(parseDistrict('Aiguerelles')).toBe('PRES_D_ARENES');
		expect(parseDistrict('Château d’O')).toBe('HOPITAUX_FACULTES');
		expect(parseDistrict('La Chamberte')).toBe('CEVENNES');
		expect(parseDistrict('Stade Philipidès')).toBe('CENTRE_VILLE');
		expect(parseDistrict('Cité créative')).toBe('CROIX_D_ARGENT');
		expect(parseDistrict('Boutonnet')).toBe('CENTRE_VILLE');
		expect(parseDistrict('Rond-point du Grand M 34070 Montpellier')).toBe('CROIX_D_ARGENT');
		expect(parseDistrict('Grand Mail')).toBe('MOSSON');
		expect(parseDistrict('Méditerranée')).toBe('PORT_MARIANNE');
	});
});
