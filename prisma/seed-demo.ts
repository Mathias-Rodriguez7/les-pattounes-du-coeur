/// <reference types="node" />

// =====================================================================
// SEED « DÉMO » : les données de départ du SITE DE TEST
// Léger et sans hasard : chaque cas de l'outil existe au moins une fois (un chat réservé,
// une adoption qui finit bientôt, un SOS à valider…), pour que les testeuses voient tout.
//
// - Les personnes de démo portent « (démo) » dans leur nom, et une adresse @test.com :
//   leurs mails sont redirigés vers la boîte de test (voir #lib/mail/recipients.ts).
// - On NE PEUT PAS se connecter avec leurs comptes (mot de passe aléatoire, jamais affiché).
// - Le seul vrai compte : l'admin, lu dans SEED_ADMIN_EMAIL et SEED_ADMIN_PASSWORD.
// - Les dates sont calculées depuis aujourd'hui : les tâches tombent toujours juste.
//
// Lancer : npx tsx prisma/seed-demo.ts (en ligne : SEED_CONFIRM=effacer-tout devant)
// Le seed complet (prisma/seed.ts) reste celui du développement en local.
// =====================================================================

import 'dotenv/config';
import { PrismaClient, type Prisma } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { S3Client, PutObjectCommand, CopyObjectCommand } from '@aws-sdk/client-s3';
import { readFile } from 'node:fs/promises';
import { randomBytes, randomUUID } from 'node:crypto';
import { hashPassword } from '../src/lib/server/hashing';

const prisma = new PrismaClient({
	adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! })
});

// =====================================================================
// SÉCURITÉS (site en ligne)
// =====================================================================
const IS_ONLINE = process.env.NODE_ENV === 'production';

/** Le seul vrai compte. En local : les identifiants habituels du seed */
const ADMIN = {
	email: (process.env.SEED_ADMIN_EMAIL ?? (IS_ONLINE ? '' : 'admin@test.com')).trim().toLowerCase(),
	password: process.env.SEED_ADMIN_PASSWORD ?? (IS_ONLINE ? '' : 'admin123'),
	firstName: process.env.SEED_ADMIN_FIRST_NAME ?? 'Admin',
	lastName: process.env.SEED_ADMIN_LAST_NAME ?? 'Pattounes'
};

/** Vérifie, AVANT d'effacer quoi que ce soit, qu'on peut lancer le seed ici */
function checkSeed() {
	if (!ADMIN.email.includes('@')) {
		throw new Error('SEED_ADMIN_EMAIL manquant : l’adresse de ton compte admin');
	}
	if (!IS_ONLINE) return;
	if (process.env.SEED_CONFIRM !== 'effacer-tout') {
		throw new Error(
			'Site en ligne : le seed efface TOUTE la base. Pour confirmer, lance-le avec SEED_CONFIRM=effacer-tout'
		);
	}
	if (ADMIN.password.length < 16) {
		throw new Error('SEED_ADMIN_PASSWORD (16 caractères minimum) doit être défini dans Coolify');
	}
}

// =====================================================================
// DATES (toutes relatives à aujourd'hui)
// =====================================================================
const DAY_MS = 86_400_000;
const now = new Date();
const addDays = (date: Date, days: number) => new Date(date.getTime() + days * DAY_MS);
const daysAgo = (days: number) => addDays(now, -days);
const hoursAgo = (hours: number) => new Date(now.getTime() - hours * 3_600_000);
const addMonths = (date: Date, months: number) => {
	const result = new Date(date);
	result.setMonth(result.getMonth() + months);
	return result;
};
const monthsAgo = (months: number) => addMonths(now, -months);
const TRIAL_MONTHS = 6;

/** Format CAAMMnnn (LAAMMnnn pour un chat libre) : C + année + mois d'arrivée + numéro d'ordre */
function catNumber(arrivedAt: Date, sequence: number, prefix: 'C' | 'L' = 'C') {
	const year = String(arrivedAt.getFullYear() % 100).padStart(2, '0');
	const month = String(arrivedAt.getMonth() + 1).padStart(2, '0');
	return `${prefix}${year}${month}${String(sequence).padStart(3, '0')}`;
}

/** « Hélène » → « helene » : pour fabriquer des emails lisibles */
const slug = (text: string) =>
	text
		.normalize('NFD')
		.replace(/[̀-ͯ]/g, '')
		.toLowerCase()
		.replace(/[^a-z]/g, '');

/** La note d'un refus, au même format que l'app (rejectForm) */
const rejectedNote = (date: Date, reason: string) =>
	`Refusée le ${date.toLocaleDateString('fr-FR', { timeZone: 'Europe/Paris' })} : ${reason}`;

// =====================================================================
// S3 : les photos et le PDF d'exemple (copiés DANS S3, rien ne transite par le seed)
// =====================================================================
const s3 = new S3Client({
	endpoint: process.env.S3_ENDPOINT,
	region: process.env.S3_REGION,
	forcePathStyle: process.env.S3_FORCE_PATH_STYLE === 'true',
	credentials: {
		accessKeyId: process.env.S3_ACCESS_KEY_ID ?? '',
		secretAccessKey: process.env.S3_SECRET_ACCESS_KEY ?? ''
	},
	requestChecksumCalculation: 'WHEN_REQUIRED',
	responseChecksumValidation: 'WHEN_REQUIRED'
});
const PUBLIC_BUCKET = process.env.S3_BUCKET_PUBLIC ?? 'pattounes-public';
const PRIVATE_BUCKET = process.env.S3_BUCKET_PRIVATE ?? 'pattounes-private';

const SAMPLE_PDF_KEY = 'seed/sample.pdf';
let samplePdfSize = 0;
const PHOTOS = ['cat1', 'cat2', 'cat3', 'cat4'].map((name) => ({
	path: `img/cats/${name}.jpg`,
	key: `seed/${name}.jpg`,
	sizeBytes: 0
}));

/** Envoie une fois les fichiers d'exemple dans S3 */
async function uploadSamples() {
	for (const photo of PHOTOS) {
		const body = await readFile(`static/${photo.path}`);
		photo.sizeBytes = body.length;
		await s3.send(
			new PutObjectCommand({
				Bucket: PUBLIC_BUCKET,
				Key: photo.key,
				Body: body,
				ContentType: 'image/jpeg'
			})
		);
	}
	const pdf = await readFile('prisma/data/samples/sample.pdf');
	samplePdfSize = pdf.length;
	for (const Bucket of [PUBLIC_BUCKET, PRIVATE_BUCKET]) {
		await s3.send(
			new PutObjectCommand({
				Bucket,
				Key: SAMPLE_PDF_KEY,
				Body: pdf,
				ContentType: 'application/pdf'
			})
		);
	}
}

/** Ajoute des photos à la galerie d'un chat (la première est la photo principale) */
async function addPhotos(catId: string, count: number, offset: number) {
	for (let k = 0; k < count; k++) {
		const photo = PHOTOS[(k + offset) % PHOTOS.length];
		const storageKey = `cats/${catId}/gallery/${randomUUID()}.jpg`;
		await s3.send(
			new CopyObjectCommand({
				Bucket: PUBLIC_BUCKET,
				CopySource: `${PUBLIC_BUCKET}/${photo.key}`,
				Key: storageKey
			})
		);
		await prisma.mediaCat.create({
			data: {
				cat: { connect: { id: catId } },
				isPrimary: k === 0,
				focalPointX: 50,
				focalPointY: 40,
				file: {
					create: {
						type: 'IMAGE',
						storageKey,
						mimeType: 'image/jpeg',
						sizeBytes: photo.sizeBytes,
						originalName: photo.path.split('/').pop(),
						isPrivate: false
					}
				}
			}
		});
	}
}

/** Une copie du PDF d'exemple, prête pour un `create` imbriqué de Media */
async function pdfMedia(folder: string, originalName: string, isPrivate: boolean) {
	const Bucket = isPrivate ? PRIVATE_BUCKET : PUBLIC_BUCKET;
	const storageKey = `${folder}/${randomUUID()}.pdf`;
	await s3.send(
		new CopyObjectCommand({ Bucket, CopySource: `${Bucket}/${SAMPLE_PDF_KEY}`, Key: storageKey })
	);
	return {
		type: 'DOCUMENT' as const,
		storageKey,
		mimeType: 'application/pdf',
		sizeBytes: samplePdfSize,
		originalName,
		isPrivate
	};
}

const DOC_FILE_NAMES = {
	SURRENDER: 'acte-abandon',
	ADOPTION_CONTRACT: 'contrat-adoption',
	ADOPTION_RETURN: 'retour-adoption'
} as const;

/** Un document du chat (toujours privé) : abandon, contrat, retour */
async function addDocument(
	cat: { id: string; catNumber: string | null },
	kind: keyof typeof DOC_FILE_NAMES,
	date: Date,
	adoptionId?: string
) {
	await prisma.catDocument.create({
		data: {
			cat: { connect: { id: cat.id } },
			kind,
			date,
			...(adoptionId && { adoption: { connect: { id: adoptionId } } }),
			media: {
				create: await pdfMedia(
					`cats/${cat.id}/documents`,
					`${cat.catNumber}_${DOC_FILE_NAMES[kind]}.pdf`,
					true
				)
			}
		}
	});
}

// =====================================================================
// LES PERSONNES
// =====================================================================
type District =
	| 'HOPITAUX_FACULTES'
	| 'CROIX_D_ARGENT'
	| 'PORT_MARIANNE'
	| 'CENTRE_VILLE'
	| 'CEVENNES'
	| 'PRES_D_ARENES'
	| 'MOSSON';

const STREETS: { address: string; district: District; postalCode: string }[] = [
	{ address: '14 rue de la Loge', district: 'CENTRE_VILLE', postalCode: '34000' },
	{ address: '8 avenue de Lodève', district: 'CEVENNES', postalCode: '34070' },
	{ address: '27 rue du Pas du Loup', district: 'CROIX_D_ARGENT', postalCode: '34070' },
	{ address: '3 place de Thessalie', district: 'PORT_MARIANNE', postalCode: '34000' },
	{ address: '41 avenue du Père Soulas', district: 'HOPITAUX_FACULTES', postalCode: '34090' },
	{ address: '19 rue de Bari', district: 'MOSSON', postalCode: '34080' },
	{ address: '6 rue des Avant-Monts', district: 'PRES_D_ARENES', postalCode: '34070' }
];

let personCount = 0;

/** Une personne de démo : « (démo) » dans le nom, une adresse @test.com, un téléphone unique */
async function person(firstName: string, lastName: string, birthYear = 1985) {
	personCount++;
	const street = STREETS[personCount % STREETS.length];
	return prisma.profil.create({
		data: {
			firstName,
			lastName: `${lastName} (démo)`,
			birthDate: new Date(`${birthYear}-0${(personCount % 9) + 1}-15`),
			email: `${slug(firstName)}.${slug(lastName)}@test.com`,
			phone: `0611${String(personCount).padStart(6, '0')}`,
			address: street.address,
			city: 'Montpellier',
			postalCode: street.postalCode,
			district: street.district
		}
	});
}

type Person = Awaited<ReturnType<typeof person>>;

/** Un mot de passe que personne ne connaît : on ne peut pas se connecter à ce compte */
const unusablePassword = () => hashPassword(randomBytes(32).toString('base64url'));

/** La partie « personne » d'un formulaire : recopiée du profil */
function personAnswers(profil: Person) {
	return {
		firstName: profil.firstName,
		lastName: profil.lastName,
		phone: profil.phone,
		email: profil.email,
		address: profil.address,
		birthDate: profil.birthDate?.toISOString().split('T')[0] ?? null,
		city: profil.city,
		postalCode: profil.postalCode,
		district: profil.district ?? undefined
	};
}

/** Le foyer décrit dans une demande d'adoption */
const ADOPTION_HOME = {
	housingSize: 75,
	hasGarden: false,
	hasPets: true,
	numberOfCats: 1,
	numberOfDogs: 0,
	numberOfChildren: 2
};

/** Les réponses d'une FA (fiche FA et candidature FA) */
const HOST_ANSWERS = {
	catAdult: 2,
	kittyAndKitten: true,
	kitten: 3,
	hasAnimalsAtHome: false,
	adultsAtHome: 2,
	childrenAtHome: 1,
	space: 80,
	homeDescription: 'Appartement lumineux avec une pièce dédiée aux chats',
	presence: 'Télétravail 3 jours par semaine',
	outdoor: 'NONE' as const,
	heal: 'LIGHT' as const,
	socialize: 'WITHOUT_EX' as const,
	car: true,
	babyFeeding: 'NO' as const
};

type CareType =
	'VACCINE' | 'TREATMENT' | 'CONTROL' | 'STERILIZE' | 'DEWORMING' | 'FIV_TEST' | 'IDENTIFICATION';

// =====================================================================
// MAIN
// =====================================================================
async function main() {
	checkSeed();
	console.log('🌱 Seed démo (site de test)...');

	// ---------------------
	// CLEAN (même ordre que prisma/seed.ts)
	// ---------------------
	console.log('🧹 Nettoyage de la base...');
	await prisma.careDocument.deleteMany();
	await prisma.catDocument.deleteMany();
	await prisma.newsCat.deleteMany();
	await prisma.catVolunteer.deleteMany();
	await prisma.placement.deleteMany();
	await prisma.adoption.deleteMany();
	await prisma.care.deleteMany();
	await prisma.sickness.deleteMany();
	await prisma.mediaCat.deleteMany();
	await prisma.news.deleteMany();
	await prisma.media.deleteMany({ where: { infoDocument: null } });
	await prisma.cat.deleteMany();
	await prisma.sos.deleteMany();
	await prisma.staffNotice.deleteMany();
	await prisma.invitation.deleteMany();
	await prisma.orgDuty.deleteMany();
	await prisma.pole.deleteMany();
	await prisma.volunteer.deleteMany();
	await prisma.host.deleteMany();
	await prisma.blacklistHistoric.deleteMany();
	await prisma.form.deleteMany();
	await prisma.session.deleteMany();
	await prisma.profil.deleteMany();

	console.log('📤 Envoi des fichiers d’exemple dans S3...');
	await uploadSamples();

	// Les vétérinaires viennent de la migration : on les réutilise pour les soins
	const vets = await prisma.veterinarian.findMany({
		where: { isActive: true },
		select: { id: true }
	});
	let careCount = 0;
	const vet = () =>
		vets.length > 0
			? { veterinarianId: vets[careCount++ % vets.length].id }
			: { veterinary: 'Clinique des Arceaux' };

	// ---------------------
	// 👤 TON COMPTE ADMIN (le seul vrai compte)
	// ---------------------
	console.log('🔐 Ton compte admin...');
	const adminProfil = await prisma.profil.create({
		data: {
			firstName: ADMIN.firstName,
			lastName: ADMIN.lastName,
			email: ADMIN.email,
			phone: '0600000001',
			address: '12 rue de l’Université',
			city: 'Montpellier',
			postalCode: '34000',
			district: 'CENTRE_VILLE'
		}
	});
	const admin = await prisma.volunteer.create({
		data: {
			password: await hashPassword(ADMIN.password),
			role: 'ADMIN',
			actif: 'ACTIVE',
			profilId: adminProfil.id
		}
	});

	// ---------------------
	// 🙋 BÉNÉVOLES DE DÉMO (6)
	// ---------------------
	console.log('🙋 Bénévoles de démo...');
	async function volunteer(
		firstName: string,
		lastName: string,
		role: 'MANAGER' | 'COMMUNICATION',
		pause?: { breakStart: Date; breakEnd: Date }
	) {
		const profil = await person(firstName, lastName);
		const created = await prisma.volunteer.create({
			data: {
				password: await unusablePassword(),
				role,
				actif: pause ? 'BREAK' : 'ACTIVE',
				breakStart: pause?.breakStart ?? null,
				breakEnd: pause?.breakEnd ?? null,
				profilId: profil.id,
				createdAt: monthsAgo(10)
			}
		});
		return { ...created, profil };
	}
	const camille = await volunteer('Camille', 'Martin', 'MANAGER');
	const lea = await volunteer('Léa', 'Bernard', 'MANAGER');
	const ines = await volunteer('Inès', 'Petit', 'COMMUNICATION');
	// En pause : revient dans 3 semaines
	const julie = await volunteer('Julie', 'Robert', 'MANAGER', {
		breakStart: daysAgo(20),
		breakEnd: addDays(now, 21)
	});
	// Bénévole ET famille d'accueil : elle demande à ne plus être FA (voir les avis)
	const sarah = await volunteer('Sarah', 'Richard', 'MANAGER');
	const manon = await volunteer('Manon', 'Durand', 'COMMUNICATION');

	// ---------------------
	// 🏠 FAMILLES D'ACCUEIL (6)
	// ---------------------
	console.log("🏠 Familles d'accueil de démo...");
	async function host(
		profilId: string,
		extra: {
			type?: 'CLASSIC' | 'LONG' | 'SOS';
			actif?: 'ACTIVE' | 'STOP';
			isAvailable?: boolean;
			unavailableSince?: Date;
			stopActivity?: string;
			stopRequestedAt?: Date;
		} = {}
	) {
		return prisma.host.create({
			data: {
				profilId,
				...HOST_ANSWERS,
				type: extra.type ?? 'CLASSIC',
				actif: extra.actif ?? 'ACTIVE',
				isAvailable: extra.isAvailable ?? true,
				unavailableSince: extra.unavailableSince ?? null,
				isStockFeed: true,
				stopActivity: extra.stopActivity ?? null,
				stopRequestedAt: extra.stopRequestedAt ?? null,
				createdAt: monthsAgo(8)
			}
		});
	}
	const claireProfil = await person('Claire', 'Lefebvre', 1979);
	const claire = await host(claireProfil.id);
	const nathalie = await host((await person('Nathalie', 'Moreau', 1968)).id, { type: 'LONG' });
	const sophie = await host((await person('Sophie', 'Garnier', 1990)).id, { type: 'SOS' });
	// F5 : indisponible depuis plus de 3 mois → « Lui demander si elle est de nouveau disponible »
	await host((await person('Émilie', 'Roux', 1987)).id, {
		isAvailable: false,
		unavailableSince: daysAgo(110)
	});
	// La FA de Sarah (bénévole) : elle a demandé hier à arrêter
	const sarahHost = await host(sarah.profilId, { stopRequestedAt: daysAgo(1) });
	// Blacklistée : ne travaille plus avec l'association
	const valerie = await person('Valérie', 'Fontaine', 1975);
	await host(valerie.id, {
		actif: 'STOP',
		isAvailable: false,
		stopActivity: 'Fin de collaboration'
	});

	// ---------------------
	// 👪 ADOPTANTS ET DEMANDEURS
	// ---------------------
	const pauline = await person('Pauline', 'Leroy', 1992);
	const thomas = await person('Thomas', 'Girard', 1988);
	const marion = await person('Marion', 'Bonnet', 1983);
	const hugo = await person('Hugo', 'Lambert', 1995);
	const chloe = await person('Chloé', 'Mercier', 1991);
	const antoine = await person('Antoine', 'Faure', 1986);
	// A rendu un chat en mauvais état, blacklisté depuis… et redemande un chat
	const kevin = await person('Kévin', 'Blanc', 1990);

	// ---------------------
	// 🚨 SOS (5), un par statut
	// ---------------------
	console.log('🚨 SOS...');
	const reporter = (firstName: string, lastName: string, reportedAt: Date) => ({
		create: [
			{
				firstName,
				lastName: `${lastName} (démo)`,
				phone: '0699000001',
				email: `${slug(firstName)}.${slug(lastName)}@test.com`,
				source: 'WEBSITE' as const,
				reportedAt
			}
		]
	});
	// À valider (S0) : un chat en danger, signalé il y a 3 heures
	await prisma.sos.create({
		data: {
			status: 'PENDING',
			reportedAt: hoursAgo(3),
			source: 'WEBSITE',
			catCount: 'FEW',
			danger: 'YES',
			seenSince: 'TODAY',
			approachable: false,
			reporters: reporter('Élodie', 'Perrin', hoursAgo(3)),
			address: 'Parking du centre commercial, avenue de la Mer',
			city: 'Montpellier',
			postalCode: '34000',
			district: 'PORT_MARIANNE',
			latitude: 43.6012,
			longitude: 3.8975,
			description:
				'Une chatte et ses chatons sous une voiture depuis 2 jours, la mère semble maigre.'
		}
	});
	// À prendre (S1) depuis 2 jours : urgent
	const sosNew = await prisma.sos.create({
		data: {
			status: 'NEW',
			reportedAt: daysAgo(2),
			source: 'WEBSITE',
			catCount: 'ONE',
			danger: 'NO',
			seenSince: 'FEW_DAYS',
			approachable: true,
			reporters: reporter('Lucas', 'Roussel', daysAgo(2)),
			address: '22 rue du Faubourg Boutonnet',
			city: 'Montpellier',
			postalCode: '34090',
			district: 'HOPITAUX_FACULTES',
			latitude: 43.6198,
			longitude: 3.8736,
			description: 'Un chat très sociable sans collier vient tous les jours chez nous.'
		}
	});
	// En cours (S2) depuis 2 semaines, sans nouvelles : « Faire le point »
	await prisma.sos.create({
		data: {
			status: 'IN_PROGRESS',
			reportedAt: daysAgo(15),
			source: 'PHONE',
			category: 'FOUND',
			catCount: 'MANY',
			danger: 'NO',
			seenSince: 'WEEKS',
			reporters: reporter('Gérard', 'Michel', daysAgo(15)),
			title: 'Colonie de la résidence Les Pins',
			address: 'Résidence Les Pins, rue de Las Sorbes',
			city: 'Montpellier',
			postalCode: '34070',
			district: 'CROIX_D_ARGENT',
			latitude: 43.5899,
			longitude: 3.8619,
			description: 'Plusieurs chats errants non stérilisés près des poubelles du parking.',
			handledById: lea.id,
			handledAt: daysAgo(14)
		}
	});
	// Clos : il a fait entrer Pirate (chat n°1)
	const sosClosed = await prisma.sos.create({
		data: {
			status: 'CLOSED',
			reportedAt: daysAgo(6),
			source: 'WEBSITE',
			category: 'FOUND',
			catCount: 'ONE',
			danger: 'UNKNOWN',
			seenSince: 'FEW_DAYS',
			approachable: true,
			reporters: reporter('Nadia', 'Chevalier', daysAgo(6)),
			address: '5 rue de la Croix de Lavit',
			city: 'Montpellier',
			postalCode: '34090',
			district: 'HOPITAUX_FACULTES',
			latitude: 43.6234,
			longitude: 3.8691,
			description: 'Un chat blessé à la patte traîne dans la cour de la résidence.',
			handledById: camille.id,
			handledAt: daysAgo(5),
			closedAt: daysAgo(3)
		}
	});
	// Sans suite : un doublon du SOS « à prendre »
	await prisma.sos.create({
		data: {
			status: 'DISMISSED',
			reportedAt: daysAgo(3),
			source: 'EMAIL',
			catCount: 'ONE',
			reporters: reporter('Lucas', 'Roussel', daysAgo(3)),
			address: '22 rue du Faubourg Boutonnet',
			city: 'Montpellier',
			postalCode: '34090',
			district: 'HOPITAUX_FACULTES',
			description: 'Toujours ce chat sans collier, il revient chaque soir.',
			handledById: camille.id,
			handledAt: daysAgo(2),
			closedAt: daysAgo(2),
			dismissReason: 'DUPLICATE',
			dismissNote: 'Même chat que le SOS du faubourg Boutonnet, déjà à prendre.'
		}
	});

	// ---------------------
	// 🐱 CHATS (15) : une situation par chat
	// ---------------------
	console.log('🐱 Chats de démo...');
	let catSequence = 0;
	// Les clés étrangères en clair (sosId…) : la forme « unchecked » de Prisma
	type CatData = Omit<Prisma.CatUncheckedCreateInput, 'catNumber' | 'createdAt'>;

	/** Un chat, ses bénévoles (la 1re est la référente), son accueil en cours, ses photos */
	async function cat(
		arrivedAt: Date,
		data: CatData,
		options: { volunteerIds?: string[]; hostId?: string; photos?: number } = {}
	) {
		catSequence++;
		const created = await prisma.cat.create({
			data: {
				hairLength: 'SHORT',
				isDeworming: true,
				...data,
				catNumber: catNumber(arrivedAt, catSequence, data.status === 'FREE' ? 'L' : 'C'),
				createdAt: arrivedAt
			}
		});
		for (const volunteerId of options.volunteerIds ?? []) {
			await prisma.catVolunteer.create({
				data: { catId: created.id, volunteerId, createdAt: arrivedAt }
			});
		}
		if (options.hostId) {
			await prisma.placement.create({
				data: {
					catId: created.id,
					hostId: options.hostId,
					status: 'ACTIVE',
					type: 'LONG',
					startDate: arrivedAt
				}
			});
		}
		if (options.photos) await addPhotos(created.id, options.photos, catSequence);
		return created;
	}

	/** Un séjour en FA terminé */
	const pastStay = (catId: string, hostId: string, startDate: Date, endDate: Date) =>
		prisma.placement.create({
			data: { catId, hostId, status: 'ENDED', type: 'LONG', startDate, endDate }
		});

	/** Un soin (nextDueDate : la date du rappel d'un vaccin) */
	const care = (
		catId: string,
		type: CareType,
		date: Date,
		reason: string,
		extra: { description?: string; nextDueDate?: Date; sicknessId?: string } = {}
	) =>
		prisma.care.create({
			data: {
				catId,
				type,
				date,
				reason,
				description: extra.description ?? 'RAS',
				nextDueDate: extra.nextDueDate ?? null,
				sicknessId: extra.sicknessId ?? null,
				...vet()
			}
		});

	/** Les soins d'arrivée habituels : vermifuge, test FIV, deux vaccins (rappel dans un an) */
	async function arrivalCares(catId: string, arrivedAt: Date, nextDueDate?: Date) {
		await care(catId, 'DEWORMING', arrivedAt, 'Vermifuge à l’arrivée', {
			description: 'Vermifuge et antiparasitaire externe'
		});
		await care(catId, 'FIV_TEST', addDays(arrivedAt, 2), 'Test FIV/FeLV à l’arrivée', {
			description: 'Négatif'
		});
		await care(catId, 'VACCINE', addDays(arrivedAt, 10), 'Primo-vaccination typhus/coryza', {
			description: 'RAS, rappel dans un mois'
		});
		await care(catId, 'VACCINE', addDays(arrivedAt, 40), 'Rappel typhus/coryza', {
			description: 'Vaccination à jour',
			nextDueDate: nextDueDate ?? addMonths(addDays(arrivedAt, 40), 12)
		});
	}
	const sterilize = (catId: string, date: Date, sex: 'MALE' | 'FEMALE') =>
		care(catId, 'STERILIZE', date, 'Stérilisation', {
			description: sex === 'FEMALE' ? 'Ovariectomie, suites simples' : 'Castration, suites simples'
		});
	const identify = (catId: string, date: Date) =>
		care(catId, 'IDENTIFICATION', date, 'Pose de puce électronique', {
			description: 'Puce posée, enregistrée à l’I-CAD'
		});
	let chipCount = 0;
	/** Un numéro de puce français : 250 + 12 chiffres */
	const chip = () => `250269${String(++chipCount).padStart(9, '0')}`;
	/** Les cases d'un chat aux soins à jour */
	const upToDate = () => ({
		isSterilize: true,
		vaccinate: 'YES' as const,
		isFivTest: true,
		isIdentify: true,
		chipId: chip()
	});

	// 1. Arrivé par le SOS clos il y a 3 jours, sans famille d'accueil → C1 « Trouver une FA »
	const pirate = await cat(
		daysAgo(3),
		{
			name: 'Pirate',
			sex: 'MALE',
			birthDate: monthsAgo(10),
			status: 'AVAILABLE',
			color: 'Noir et blanc',
			origin: 'Trouvé dans la rue',
			sosId: sosClosed.id,
			vaccinate: 'NO',
			description: 'Blessé à la patte, très doux malgré tout.'
		},
		{ volunteerIds: [camille.id], photos: 1 }
	);
	await care(pirate.id, 'DEWORMING', daysAgo(3), 'Vermifuge à l’arrivée');

	// 2. Proposé à deux FA qui ne répondent pas → C2 « Relancer ou annuler les FA contactées »
	const noisette = await cat(
		daysAgo(12),
		{
			name: 'Noisette',
			sex: 'FEMALE',
			birthDate: monthsAgo(14),
			status: 'AVAILABLE',
			color: 'Tigrée marron',
			origin: 'Abandon',
			vaccinate: 'PARTIAL',
			description: 'Câline et bavarde, aime les genoux.',
			isOkCat: true
		},
		{ volunteerIds: [lea.id], photos: 2 }
	);
	await care(noisette.id, 'VACCINE', daysAgo(8), 'Primo-vaccination typhus/coryza');
	// Proposée à deux FA : un placement classique chez l'une, un relais chez l'autre
	for (const [hostId, days, type] of [
		[claire.id, 6, 'LONG'],
		[sophie.id, 4, 'SHORT']
	] as const) {
		await prisma.placement.create({
			data: {
				catId: noisette.id,
				hostId,
				type,
				status: 'PROPOSED',
				createdAt: daysAgo(days)
			}
		});
	}

	// 3. En FA mais sans bénévole → C3 « Associer une bénévole » ; pas identifié → V4
	const grisou = await cat(
		daysAgo(25),
		{
			name: 'Grisou',
			sex: 'MALE',
			birthDate: monthsAgo(18),
			status: 'AVAILABLE',
			color: 'Gris',
			origin: 'Abandon',
			isSterilize: true,
			vaccinate: 'YES',
			isFivTest: true,
			description: 'Calme et indépendant, parfait pour un appartement.'
		},
		{ hostId: claire.id, photos: 2 }
	);
	await arrivalCares(grisou.id, daysAgo(25));
	await sterilize(grisou.id, daysAgo(20), 'MALE');
	// Julie le suivait avant sa pause (l'historique des bénévoles du chat)
	await prisma.catVolunteerHistory.create({
		data: { catId: grisou.id, volunteerId: julie.id, startedAt: daysAgo(25), endedAt: daysAgo(10) }
	});

	// 4. Fiche incomplète depuis 15 jours (ni photo, ni âge, sexe inconnu…) → C4
	await cat(
		daysAgo(15),
		{
			name: 'Mistigri',
			sex: 'UNKNOWN',
			status: 'AVAILABLE',
			origin: 'Trouvé dans la rue',
			hairLength: null
		},
		{ volunteerIds: [camille.id], hostId: sophie.id }
	);

	// 5. Chaton en socialisation, avec un coryza en cours, chez Sarah (qui veut arrêter)
	const plume = await cat(
		daysAgo(30),
		{
			name: 'Plume',
			sex: 'FEMALE',
			birthDate: monthsAgo(3),
			status: 'SOCIALIZE',
			color: 'Écaille de tortue',
			origin: 'Portée trouvée',
			vaccinate: 'PARTIAL',
			description: 'Encore craintive : il lui faut une famille patiente.'
		},
		{ volunteerIds: [sarah.id], hostId: sarahHost.id, photos: 1 }
	);
	const coryza = await prisma.sickness.create({
		data: {
			catId: plume.id,
			name: 'Coryza',
			description: 'Éternuements, yeux qui coulent',
			treatment: 'Antibiotiques 10 jours, lavage des yeux',
			startDate: daysAgo(6),
			status: 'ACTIVE'
		}
	});
	await care(plume.id, 'DEWORMING', daysAgo(30), 'Vermifuge à l’arrivée');
	await care(plume.id, 'VACCINE', daysAgo(10), 'Primo-vaccination typhus/coryza');
	await care(plume.id, 'TREATMENT', daysAgo(5), 'Traitement : Coryza', {
		description: 'Antibiotiques 10 jours, lavage des yeux',
		sicknessId: coryza.id
	});

	// 6. Soins à jour depuis 2 mois, pas encore proposé → C5 « Proposer à l'adoption ? »
	const caramel = await cat(
		daysAgo(60),
		{
			name: 'Caramel',
			sex: 'MALE',
			birthDate: monthsAgo(24),
			status: 'AVAILABLE',
			color: 'Roux',
			origin: 'Abandon',
			...upToDate(),
			description: 'Gros câlin, s’entend avec tout le monde.',
			isOkCat: true,
			isOkDog: true,
			isOkChild: true
		},
		{ volunteerIds: [lea.id], hostId: nathalie.id, photos: 3 }
	);
	await arrivalCares(caramel.id, daysAgo(60));
	await sterilize(caramel.id, daysAgo(50), 'MALE');
	await identify(caramel.id, daysAgo(50));

	// 7. Publication demandée par Camille → C7 « Valider la publication » (Communication)
	const reglisse = await cat(
		daysAgo(45),
		{
			name: 'Réglisse',
			sex: 'FEMALE',
			birthDate: monthsAgo(30),
			status: 'AVAILABLE',
			color: 'Noire',
			origin: 'Abandon',
			...upToDate(),
			description: 'Discrète au début, puis très attachante.',
			isOkCat: true,
			publicationRequestedAt: daysAgo(2),
			publicationRequestedById: camille.id
		},
		{ volunteerIds: [camille.id], hostId: claire.id, photos: 3 }
	);
	await arrivalCares(reglisse.id, daysAgo(45));
	await sterilize(reglisse.id, daysAgo(38), 'FEMALE');
	await identify(reglisse.id, daysAgo(38));

	// 8. Publication refusée par la Communication, avec un mot pour la bénévole
	const biscotte = await cat(
		daysAgo(50),
		{
			name: 'Biscotte',
			sex: 'FEMALE',
			birthDate: monthsAgo(9),
			status: 'AVAILABLE',
			color: 'Crème',
			origin: 'Abandon',
			...upToDate(),
			description: 'Joueuse et curieuse.',
			publicationRefusedAt: daysAgo(3),
			publicationRefusalNote:
				'Les photos sont floues : peux-tu en ajouter deux plus nettes avant de redemander ?'
		},
		{ volunteerIds: [sarah.id], hostId: nathalie.id, photos: 1 }
	);
	await arrivalCares(biscotte.id, daysAgo(50));
	await sterilize(biscotte.id, daysAgo(40), 'FEMALE');
	await identify(biscotte.id, daysAgo(40));

	// 9. Sur le site, avec des demandes d'adoption ; rappel de vaccin en retard → V1
	const moustache = await cat(
		monthsAgo(13),
		{
			name: 'Moustache',
			sex: 'MALE',
			birthDate: monthsAgo(48),
			status: 'AVAILABLE',
			isVisible: true,
			publishedAt: daysAgo(20),
			color: 'Blanc et roux',
			origin: 'Abandon',
			...upToDate(),
			description: 'Un vrai pacha qui adore les siestes au soleil.',
			isOkCat: true,
			isOkChild: true
		},
		{ volunteerIds: [ines.id], hostId: sophie.id, photos: 4 }
	);
	await arrivalCares(moustache.id, monthsAgo(13), daysAgo(14));
	await sterilize(moustache.id, monthsAgo(12), 'MALE');
	await identify(moustache.id, monthsAgo(12));

	// 10. Réservé : une famille est en cours (bandeau « Réservé » sur le site)
	const caline = await cat(
		daysAgo(90),
		{
			name: 'Câline',
			sex: 'FEMALE',
			birthDate: monthsAgo(20),
			status: 'AVAILABLE',
			isVisible: true,
			publishedAt: daysAgo(40),
			color: 'Tigrée grise',
			origin: 'Abandon',
			...upToDate(),
			description: 'Porte bien son nom : toujours collée à vous.',
			isOkChild: true,
			reservedAt: daysAgo(4),
			reservedById: ines.id
		},
		{ volunteerIds: [camille.id], hostId: claire.id, photos: 2 }
	);
	await arrivalCares(caline.id, daysAgo(90));
	await sterilize(caline.id, daysAgo(80), 'FEMALE');
	await identify(caline.id, daysAgo(80));

	// 11. Adopté à l'essai : fin d'essai dans 5 jours → A2 ; pas encore stérilisé → V2
	const filouAdoptedAt = addDays(monthsAgo(TRIAL_MONTHS), 5);
	const filouArrival = addDays(filouAdoptedAt, -45);
	const filou = await cat(
		filouArrival,
		{
			name: 'Filou',
			sex: 'MALE',
			birthDate: monthsAgo(8),
			status: 'ADOPTED',
			isVisible: true,
			publishedAt: addDays(filouAdoptedAt, -30),
			color: 'Roux et blanc',
			origin: 'Portée trouvée',
			vaccinate: 'YES',
			isFivTest: true,
			isIdentify: true,
			chipId: chip(),
			description: 'Petit clown de la maison.'
		},
		{ volunteerIds: [lea.id], photos: 2 }
	);
	await arrivalCares(filou.id, filouArrival);
	await identify(filou.id, addDays(filouAdoptedAt, -20));
	await pastStay(filou.id, nathalie.id, filouArrival, filouAdoptedAt);
	const filouAdoption = await prisma.adoption.create({
		data: {
			catId: filou.id,
			profilId: thomas.id,
			status: 'TRIAL',
			trialEndsAt: addMonths(filouAdoptedAt, TRIAL_MONTHS),
			adoptedAt: filouAdoptedAt,
			createdAt: filouAdoptedAt
		}
	});
	await addDocument(filou, 'ADOPTION_CONTRACT', filouAdoptedAt, filouAdoption.id);

	// 12. Adoption définitive : propriétaire changé sur l'I-CAD
	const pralineArrival = monthsAgo(10);
	const pralineAdoptedAt = monthsAgo(8);
	const pralineFinal = addDays(addMonths(pralineAdoptedAt, TRIAL_MONTHS), 3);
	const praline = await cat(
		pralineArrival,
		{
			name: 'Praline',
			sex: 'FEMALE',
			birthDate: monthsAgo(36),
			status: 'ADOPTED',
			color: 'Écaille de tortue',
			origin: 'Abandon',
			...upToDate(),
			description: 'Douce et posée.'
		},
		{ volunteerIds: [camille.id], photos: 2 }
	);
	await arrivalCares(praline.id, pralineArrival);
	await sterilize(praline.id, addDays(pralineArrival, 15), 'FEMALE');
	await identify(praline.id, addDays(pralineArrival, 15));
	await addDocument(praline, 'SURRENDER', pralineArrival);
	await pastStay(praline.id, claire.id, pralineArrival, pralineAdoptedAt);
	const pralineAdoption = await prisma.adoption.create({
		data: {
			catId: praline.id,
			profilId: marion.id,
			status: 'FINAL',
			trialEndsAt: addMonths(pralineAdoptedAt, TRIAL_MONTHS),
			finalizedAt: pralineFinal,
			icadTransferredAt: pralineFinal,
			adoptedAt: pralineAdoptedAt,
			createdAt: pralineAdoptedAt
		}
	});
	await addDocument(praline, 'ADOPTION_CONTRACT', pralineAdoptedAt, pralineAdoption.id);

	// 13. Adoption annulée : rendu par Kévin (blacklisté depuis), de nouveau à l'adoption
	const tigrouArrival = monthsAgo(9);
	const returnStart = monthsAgo(5);
	const returnEnd = monthsAgo(4);
	const tigrou = await cat(
		tigrouArrival,
		{
			name: 'Tigrou',
			sex: 'MALE',
			birthDate: monthsAgo(40),
			status: 'AVAILABLE',
			isVisible: true,
			publishedAt: addDays(returnEnd, 20),
			color: 'Tigré',
			origin: 'Abandon',
			...upToDate(),
			description: 'A eu un retour difficile, il reprend confiance doucement.'
		},
		{ volunteerIds: [lea.id], photos: 2 }
	);
	await arrivalCares(tigrou.id, tigrouArrival);
	await sterilize(tigrou.id, monthsAgo(8), 'MALE');
	await identify(tigrou.id, monthsAgo(8));
	await pastStay(tigrou.id, claire.id, tigrouArrival, returnStart);
	await prisma.placement.create({
		data: {
			catId: tigrou.id,
			hostId: nathalie.id,
			status: 'ACTIVE',
			type: 'LONG',
			startDate: returnEnd
		}
	});
	const tigrouAdoption = await prisma.adoption.create({
		data: {
			catId: tigrou.id,
			profilId: kevin.id,
			status: 'CANCELLED',
			trialEndsAt: addMonths(returnStart, TRIAL_MONTHS),
			adoptedAt: returnStart,
			endDate: returnEnd,
			cancelReason: 'Chat rendu en mauvais état, refus de tout contact.',
			createdAt: returnStart
		}
	});
	await addDocument(tigrou, 'ADOPTION_CONTRACT', returnStart, tigrouAdoption.id);
	await addDocument(tigrou, 'ADOPTION_RETURN', returnEnd, tigrouAdoption.id);

	// 14. Chat libre : attrapé, stérilisé, relâché sur son lieu de vie
	const sesame = await cat(
		daysAgo(40),
		{
			name: 'Sésame',
			sex: 'FEMALE',
			birthDate: monthsAgo(30),
			status: 'FREE',
			color: 'Tigrée',
			origin: 'Chat libre',
			isSterilize: true,
			vaccinate: 'NO',
			isIdentify: true,
			chipId: chip(),
			outdoorNeed: 'GARDEN',
			description: 'Chat de colonie, stérilisée puis relâchée sur son lieu de vie.',
			freeInfo: {
				create: {
					payer: 'MONTPELLIER',
					address: 'Résidence Les Pins, rue de Las Sorbes',
					city: 'Montpellier',
					postalCode: '34070',
					district: 'CROIX_D_ARGENT',
					latitude: 43.5899,
					longitude: 3.8619,
					feederName: 'Gérard Michel (démo)',
					feederContact: '0699000002',
					notes: 'Nourrie tous les soirs vers 19 h.'
				}
			}
		},
		{ volunteerIds: [lea.id], photos: 1 }
	);
	await sterilize(sesame.id, daysAgo(38), 'FEMALE');
	await identify(sesame.id, daysAgo(38));
	await prisma.placement.create({
		data: {
			catId: sesame.id,
			hostId: sophie.id,
			status: 'ENDED',
			type: 'SHORT',
			startDate: daysAgo(40),
			endDate: daysAgo(30)
		}
	});

	// 15. Décédée, après une maladie chronique
	const olive = await cat(
		monthsAgo(4),
		{
			name: 'Olive',
			sex: 'FEMALE',
			birthDate: monthsAgo(170),
			status: 'DEAD',
			color: 'Grise et blanche',
			origin: 'Abandon',
			isAlreadySterilized: true,
			vaccinate: 'YES',
			isFivTest: true,
			description: 'Une mamie très douce, partie paisiblement.'
		},
		{ volunteerIds: [manon.id], photos: 1 }
	);
	await arrivalCares(olive.id, monthsAgo(4));
	await prisma.sickness.create({
		data: {
			catId: olive.id,
			name: 'Insuffisance rénale',
			description: 'Maladie chronique du sujet âgé',
			treatment: 'Alimentation rénale, contrôles réguliers',
			startDate: monthsAgo(3),
			status: 'TREATED'
		}
	});
	await pastStay(olive.id, nathalie.id, monthsAgo(4), daysAgo(20));

	// ---------------------
	// 📝 DEMANDES
	// ---------------------
	console.log('📝 Demandes...');
	async function adoptionForm(input: {
		type?: 'ADOPTION_SPECIFIC' | 'ADOPTION_FLEXIBLE';
		profil: Person;
		status: 'PENDING' | 'IN_PROGRESS' | 'APPROVED' | 'REJECTED';
		createdAt: Date;
		catId?: string;
		assignedToId?: string;
		notes?: string;
		decidedAt?: Date;
	}) {
		const type = input.type ?? 'ADOPTION_SPECIFIC';
		await prisma.form.create({
			data: {
				type,
				status: input.status,
				email: input.profil.email,
				catId: input.catId ?? null,
				assignedToId: input.assignedToId ?? null,
				createdAt: input.createdAt,
				decidedAt: input.decidedAt ?? null,
				notes: input.notes ?? null,
				data: {
					...personAnswers(input.profil),
					...(type === 'ADOPTION_FLEXIBLE' && {
						catAge: 'adult',
						catSex: 'free',
						furLength: 'free',
						temperament: 'Calme et câlin'
					}),
					...ADOPTION_HOME
				}
			}
		});
	}

	// Moustache : une demande qui attend depuis 6 jours (urgente) et celle de Kévin (blacklisté)
	await adoptionForm({
		profil: pauline,
		status: 'PENDING',
		catId: moustache.id,
		assignedToId: ines.id,
		createdAt: daysAgo(6)
	});
	await adoptionForm({
		profil: kevin,
		status: 'PENDING',
		catId: moustache.id,
		assignedToId: ines.id,
		createdAt: daysAgo(2)
	});
	// Câline (réservée) : la demande en cours de traitement
	await adoptionForm({
		profil: hugo,
		status: 'IN_PROGRESS',
		catId: caline.id,
		assignedToId: camille.id,
		createdAt: daysAgo(10)
	});
	// Les demandes acceptées des trois adoptions
	await adoptionForm({
		profil: thomas,
		status: 'APPROVED',
		catId: filou.id,
		assignedToId: lea.id,
		createdAt: addDays(filouAdoptedAt, -12),
		decidedAt: addDays(filouAdoptedAt, -5)
	});
	await adoptionForm({
		profil: marion,
		status: 'APPROVED',
		catId: praline.id,
		assignedToId: camille.id,
		createdAt: addDays(pralineAdoptedAt, -15),
		decidedAt: addDays(pralineAdoptedAt, -7)
	});
	await adoptionForm({
		profil: kevin,
		status: 'APPROVED',
		catId: tigrou.id,
		assignedToId: lea.id,
		createdAt: addDays(returnStart, -10),
		decidedAt: addDays(returnStart, -3)
	});
	// Refusée : Filou a été adopté par une autre famille
	await adoptionForm({
		profil: chloe,
		status: 'REJECTED',
		catId: filou.id,
		assignedToId: lea.id,
		createdAt: addDays(filouAdoptedAt, -8),
		decidedAt: filouAdoptedAt,
		notes: 'Chat adopté par une autre famille.'
	});
	// Refusée par la bénévole, avec la raison
	await adoptionForm({
		profil: antoine,
		status: 'REJECTED',
		catId: tigrou.id,
		assignedToId: lea.id,
		createdAt: daysAgo(30),
		decidedAt: daysAgo(27),
		notes: rejectedNote(daysAgo(27), 'Logement sans fenêtres sécurisées')
	});
	// Une demande libre (sans chat précis), pas encore répartie
	await adoptionForm({
		type: 'ADOPTION_FLEXIBLE',
		profil: chloe,
		status: 'PENDING',
		createdAt: daysAgo(1)
	});

	// Candidatures bénévole : à étudier, suivie par toi, refusée
	async function volunteerForm(
		profil: Person,
		status: 'PENDING' | 'IN_PROGRESS' | 'REJECTED',
		createdAt: Date
	) {
		const decidedAt = status === 'REJECTED' ? addDays(createdAt, 7) : null;
		const form = await prisma.form.create({
			data: {
				type: 'VOLUNTEER',
				status,
				email: profil.email,
				createdAt,
				decidedAt,
				notes: decidedAt ? rejectedNote(decidedAt, 'Pas de réponse après deux relances') : null,
				data: {
					...personAnswers(profil),
					hasCatExperience: true,
					catExperienceDescription: 'J’ai toujours eu des chats, dont un diabétique.',
					hasAssociationExperience: false,
					hasMedicalCareExperience: false,
					hasTransportExperience: true,
					car: true,
					availability: 'MEDIUM',
					availabilityDuration: 'LONG_TERM',
					canHelpWeekdays: true,
					canHelpWeekends: true,
					canHelpEmergencies: false,
					motivation: 'Donner de mon temps pour les chats de mon quartier.'
				}
			}
		});
		if (status === 'IN_PROGRESS') {
			await prisma.formAssignee.create({ data: { formId: form.id, volunteerId: admin.id } });
		}
	}
	await volunteerForm(await person('Aurélie', 'Gauthier', 1994), 'PENDING', daysAgo(2));
	await volunteerForm(await person('Benoît', 'Lemoine', 1981), 'IN_PROGRESS', daysAgo(9));
	await volunteerForm(await person('Cécile', 'Dupuis', 1977), 'REJECTED', daysAgo(60));

	// Candidatures FA : une à confier à une bénévole (F4), celle de Claire (acceptée)
	async function hostForm(
		profil: Person,
		status: 'PENDING' | 'APPROVED',
		createdAt: Date,
		assignedToId: string | null
	) {
		await prisma.form.create({
			data: {
				type: 'HOST',
				status,
				email: profil.email,
				createdAt,
				assignedToId,
				decidedAt: status === 'APPROVED' ? addDays(createdAt, 10) : null,
				data: {
					...personAnswers(profil),
					...HOST_ANSWERS,
					type: 'CLASSIC',
					motivation: 'Nous avons de la place et du temps pour accueillir.'
				}
			}
		});
	}
	await hostForm(await person('Damien', 'Carpentier', 1989), 'PENDING', daysAgo(3), null);
	await hostForm(claireProfil, 'APPROVED', monthsAgo(9), camille.id);

	// Une proposition de partenariat
	await prisma.form.create({
		data: {
			type: 'COLAB',
			status: 'PENDING',
			email: 'contact@animalerie-demo.test',
			createdAt: daysAgo(5),
			data: {
				firstName: 'Fabrice',
				lastName: 'Morin (démo)',
				companyName: 'Animalerie des Arceaux (démo)',
				email: 'contact@animalerie-demo.test',
				phone: '0699000003',
				presentation: 'Animalerie à Montpellier depuis 12 ans.',
				partnershipProposal: 'Une collecte de croquettes en magasin chaque trimestre.'
			}
		}
	});

	// Invitations pas encore acceptées : FA (lien qui expire dans 3 jours → F2),
	// bénévole (lien expiré → B2)
	const fakeToken = () => randomBytes(32).toString('hex');
	await prisma.invitation.createMany({
		data: [
			{
				kind: 'HOST',
				email: 'agathe.morel@example.com',
				data: { firstName: 'Agathe', lastName: 'Morel (démo)', email: 'agathe.morel@example.com' },
				tokenHash: fakeToken(),
				expiresAt: addDays(now, 3),
				createdById: admin.id
			},
			{
				kind: 'VOLUNTEER',
				email: 'romane.faure@example.com',
				data: {
					firstName: 'Romane',
					lastName: 'Faure (démo)',
					email: 'romane.faure@example.com'
				},
				tokenHash: fakeToken(),
				expiresAt: daysAgo(5),
				createdById: admin.id
			}
		]
	});

	// ---------------------
	// 🚫 BLACKLIST
	// ---------------------
	console.log('🚫 Blacklist...');
	await prisma.blacklistHistoric.createMany({
		data: [
			{
				profilId: kevin.id,
				email: kevin.email,
				description: 'Chat rendu en mauvais état, refus de tout contact.',
				isBlacklisted: true
			},
			{
				profilId: valerie.id,
				email: valerie.email,
				description: 'Chats laissés sans soins pendant une absence.',
				isBlacklisted: true
			},
			{
				email: 'demandes.frauduleuses@exemple.fr',
				description: 'Plusieurs demandes avec de fausses informations.',
				isBlacklisted: true
			}
		]
	});

	// ---------------------
	// 📰 NEWS (une de chaque type)
	// ---------------------
	console.log('📰 News...');
	async function news(
		type: 'NEWS' | 'EVENT' | 'HISTORY' | 'NEWSCATS',
		title: string,
		content: string | null,
		createdAt: Date,
		catIds: string[] = []
	) {
		await prisma.news.create({
			data: {
				type,
				title,
				content,
				createdAt,
				// Un PDF par news, sauf pour les News chats
				...(type !== 'NEWSCATS' && {
					media: { create: await pdfMedia('news', 'newsletter.pdf', false) }
				}),
				...(catIds.length > 0 && { cats: { create: catIds.map((catId) => ({ catId })) } })
			}
		});
	}
	await news(
		'NEWS',
		'Bienvenue sur le site de test !',
		'Une news d’exemple, avec son PDF joint.',
		daysAgo(30)
	);
	await news(
		'EVENT',
		'Stand au marché des Arceaux',
		'Venez nous rencontrer ! Toutes les infos pratiques sont dans le document joint.',
		daysAgo(15)
	);
	await news(
		'HISTORY',
		'L’histoire de Praline',
		'Une histoire qui nous tient à cœur, racontée par sa bénévole.',
		daysAgo(60)
	);
	await news('NEWSCATS', 'Ils cherchent une famille', null, daysAgo(10), [moustache.id, tigrou.id]);

	// ---------------------
	// 👋 AVIS DU DASHBOARD ADMIN
	// ---------------------
	console.log('👋 Avis du dashboard admin...');
	// Le départ d'une bénévole il y a 3 jours : ce qu'elle suivait a été rendu
	await prisma.staffNotice.create({
		data: {
			kind: 'VOLUNTEER_LEFT',
			personName: 'Sylvie Moreau (démo)',
			createdAt: daysAgo(3),
			items: [
				{ kind: 'cat', id: grisou.id, label: 'Grisou', note: 'sans bénévole', priority: true },
				{
					kind: 'sos',
					id: sosNew.id,
					label: 'SOS 22 rue du Faubourg Boutonnet, Montpellier',
					note: 'de retour dans le pool « À prendre »'
				}
			]
		}
	});
	// Sarah (bénévole et FA) demande à ne plus être FA : Plume est chez elle
	await prisma.staffNotice.create({
		data: {
			kind: 'HOST_STOP_REQUESTED',
			personName: `${sarah.profil.firstName} ${sarah.profil.lastName}`,
			hostId: sarahHost.id,
			createdAt: daysAgo(1)
		}
	});

	// ---------------------
	// 🏛️ ORGANIGRAMME (même structure que prisma/seed.ts)
	// ---------------------
	console.log('🏛️ Organigramme...');
	for (const [id, bureauRole] of [
		[admin.id, 'PRESIDENT'],
		[camille.id, 'VICE_PRESIDENT'],
		[lea.id, 'TREASURER'],
		[ines.id, 'SECRETARY']
	] as const) {
		await prisma.volunteer.update({ where: { id }, data: { bureauRole } });
	}
	const pole = (name: string, color: string, order: number, icon: string) =>
		prisma.pole.create({ data: { name, color, order, icon } });
	const poleSos = await pole('Pôle SOS', 'amber', 0, 'siren');
	const poleFa = await pole("Familles d'accueil", 'coral', 1, 'home');
	const poleCom = await pole('Communication', 'teal', 2, 'megaphone');
	const poleDons = await pole('Dons', 'blue', 3, 'gift');
	// Sans membres : il sert aux étapes du parcours (l'organigramme cache les pôles vides)
	const poleAdoption = await pole('Adoption', 'pink', 4, 'adopt');
	// [pôle, responsable, [fonction, membres][]]
	const poleMembers: [string, string, [string, string[]][]][] = [
		[poleSos.id, lea.id, [['Gestion et trappage', [camille.id, julie.id]]]],
		[poleFa.id, admin.id, [['Gestionnaires FA', [camille.id, sarah.id]]]],
		[poleCom.id, ines.id, [['Réseaux sociaux et partenariats', [manon.id]]]],
		[poleDons.id, julie.id, [['Stock et opérations caddies', [manon.id]]]]
	];
	for (const [poleId, leadId, groups] of poleMembers) {
		await prisma.poleMember.create({ data: { poleId, volunteerId: leadId, isLead: true } });
		for (const [fonction, ids] of groups) {
			for (const volunteerId of ids) {
				await prisma.poleMember.create({ data: { poleId, volunteerId, fonction } });
			}
		}
	}

	type DutySeed = {
		title: string;
		detail?: string;
		note?: string;
		link?: string;
		poleId?: string;
		people?: string[];
		icon?: string;
		actor?: string;
		items?: string[];
		/** Une demande : le titre de l'étape où elle entre */
		target?: string;
	};
	const steps: DutySeed[] = [
		{
			title: 'SOS reçu',
			icon: 'siren',
			actor: 'Formulaire du site',
			detail: 'Une personne signale un chat sur le site.',
			items: ['Le SOS arrive « À valider » sur la page SOS', "Un mail part à l'association"],
			link: '/dashboard/sos',
			poleId: poleSos.id,
			people: [lea.id]
		},
		{
			title: 'Validé',
			icon: 'gavel',
			actor: 'Décisionnaire',
			detail: 'Une décisionnaire décide si l’association prend en charge.',
			items: [
				'Valider : le SOS passe « À prendre »',
				'Ou classer sans suite, avec un motif',
				'Fusionner les doublons, relier les SOS proches'
			],
			link: '/dashboard/sos?vue=PENDING',
			poleId: poleSos.id
		},
		{
			title: 'Pris en charge',
			icon: 'paw',
			actor: 'Gestionnaire SOS',
			items: [
				'Prendre le SOS (il passe dans « Mes SOS »)',
				'Trapper si besoin, noter le suivi',
				'Créer la fiche du chat depuis le SOS',
				'Clôturer le SOS'
			],
			link: '/dashboard/sos',
			poleId: poleSos.id
		},
		{
			title: 'Placé en FA',
			icon: 'home',
			actor: 'Gestionnaire FA',
			items: [
				'Proposer le chat à des FA disponibles',
				'Relancer les FA qui ne répondent pas',
				'Valider le placement quand une FA accepte'
			],
			link: '/dashboard/chat',
			poleId: poleFa.id,
			people: [camille.id, sarah.id]
		},
		{
			title: 'La bénévole gère le chat',
			icon: 'check',
			actor: 'Bénévole du chat',
			items: [
				'Remplir la fiche : santé, caractère, compatibilités',
				'Ajouter les photos',
				'Noter les soins et les visites véto',
				'Rester en lien avec la FA'
			],
			link: '/dashboard/chat',
			poleId: poleFa.id
		},
		{
			title: 'Demande de publication',
			icon: 'send',
			actor: 'Bénévole du chat',
			items: ['Vérifier que la fiche est complète', 'Cliquer sur « Demander la publication »'],
			link: '/dashboard/chat',
			poleId: poleCom.id
		},
		{
			title: 'Publication validée',
			icon: 'megaphone',
			actor: 'Bénévole Communication',
			items: [
				'Relire la fiche et les photos',
				'Valider : le chat apparaît sur le site',
				'Ou refuser, avec un mot pour la bénévole',
				'Partager sur les réseaux'
			],
			link: '/dashboard/chat',
			poleId: poleCom.id,
			people: [ines.id, manon.id]
		},
		{
			title: "Demande d'adoption",
			icon: 'form',
			actor: 'Personne en particulier',
			items: [
				"La famille remplit le formulaire d'adoption du site",
				'La demande arrive dans Formulaires'
			],
			link: '/dashboard/forms',
			poleId: poleAdoption.id
		},
		{
			title: 'Réservé',
			icon: 'bookmark',
			actor: 'Bénévole du chat, validé par Communication',
			items: [
				'La bénévole du chat demande la réservation',
				'Une bénévole Communication la valide : bandeau « Réservé » sur le site'
			],
			link: '/dashboard/chat',
			poleId: poleAdoption.id
		},
		{
			title: 'Adopté',
			icon: 'heart',
			actor: 'Bénévole du chat',
			detail: 'Chaque bénévole gère l’adoption de son chat.',
			items: [
				'Rencontrer la famille, faire signer le contrat',
				"Enregistrer l'adoption (période d'essai de 6 mois)",
				'Changer le propriétaire sur ICAD'
			],
			link: '/dashboard/chat',
			poleId: poleAdoption.id
		}
	];
	const entries: DutySeed[] = [
		{
			title: 'Chat sauvage, blessé, chatons',
			icon: 'cat',
			target: 'SOS reçu',
			detail:
				'Chat blessé, à stériliser, minette avec ses chatons, chat sociable abandonné dehors.',
			note: 'Formulaire SOS du site',
			link: '/agir',
			poleId: poleSos.id,
			people: [lea.id]
		},
		{
			title: 'Abandon, questions diverses',
			icon: 'mail',
			target: 'SOS reçu',
			detail:
				'Particulier qui abandonne son chat, chat perdu, problème de comportement, besoin de conseils.',
			note: "Mail de l'association",
			people: [camille.id]
		},
		{
			title: 'Devenir FA ou bénévole',
			icon: 'join',
			target: 'Placé en FA',
			note: 'Formulaires du site',
			link: '/agir',
			people: [admin.id]
		},
		{
			title: 'Adopter un chat',
			icon: 'adopt',
			target: "Demande d'adoption",
			detail: 'Adoption ou conseils sur une adoption.',
			note: 'Mail adoptions',
			link: '/adoptions',
			people: [admin.id]
		},
		{
			title: 'Chats libres à stériliser',
			icon: 'scissors',
			detail: "Protocole de la Mairie, ou prise en charge par l'association.",
			note: 'Mail chats libres'
		}
	];
	const supports: DutySeed[] = [
		{
			title: 'Stock et caddies',
			icon: 'package',
			items: ['Stock', 'Opérations caddies'],
			poleId: poleDons.id,
			people: [julie.id, manon.id]
		},
		{
			title: 'Argent et adhésions',
			icon: 'coins',
			items: ['Teaming', 'Cagnotte', 'Adhésions HelloAsso'],
			people: [lea.id]
		},
		{
			title: 'Partenariats',
			icon: 'handshake',
			items: ['Almo', 'Zoomalia', 'Lilo'],
			poleId: poleCom.id
		},
		{
			title: 'Réseaux sociaux',
			icon: 'share',
			items: ['Instagram', 'Facebook', 'TikTok', 'YouTube', 'Newsletter'],
			poleId: poleCom.id
		}
	];
	// Les étapes d'abord : les demandes pointent vers elles
	const stepIds = new Map<string, string>();
	const sections: ['STEP' | 'ENTRY' | 'SUPPORT', DutySeed[]][] = [
		['STEP', steps],
		['ENTRY', entries],
		['SUPPORT', supports]
	];
	for (const [section, list] of sections) {
		for (const [order, { people = [], target, ...duty }] of list.entries()) {
			const created = await prisma.orgDuty.create({
				data: {
					section,
					order,
					...duty,
					targetStepId: target ? stepIds.get(target) : undefined,
					people: { create: people.map((volunteerId) => ({ volunteerId })) }
				}
			});
			if (section === 'STEP') stepIds.set(duty.title, created.id);
		}
	}

	// ---------------------
	// 📊 RÉSUMÉ
	// ---------------------
	const catsByStatus = await prisma.cat.groupBy({ by: ['status'], _count: true });
	console.log('✅ Seed démo terminé !');
	console.log(`  - Chats : ${catsByStatus.map((c) => `${c.status} ${c._count}`).join(', ')}`);
	console.log(
		`  - ${await prisma.volunteer.count()} bénévoles (dont toi), ${await prisma.host.count()} FA, ` +
			`${await prisma.sos.count()} SOS, ${await prisma.form.count()} demandes`
	);
	console.log(`  - Connexion : ${ADMIN.email}`);
	console.log("  - Ensuite : npx tsx scripts/import-info-documents.ts (documents d'information)");
}

main()
	.catch((error) => {
		console.error(error);
		process.exitCode = 1;
	})
	.finally(async () => {
		await prisma.$disconnect();
	});
