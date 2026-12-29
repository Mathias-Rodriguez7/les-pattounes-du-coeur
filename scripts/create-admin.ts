/// <reference types="node" />
// =====================================================================
// CRÉER (OU RÉPARER) UN COMPTE ADMIN, sans les données de démo du seed.
//
//   docker compose exec app npx tsx scripts/create-admin.ts
//
// Le script pose les questions dans le terminal ; le mot de passe est tapé masqué et n'est
// jamais affiché ni enregistré en clair (seulement son empreinte argon2, comme le site).
// En prod : la même commande, depuis le terminal du conteneur dans Coolify.
//
// Si l'email existe déjà avec un compte bénévole : il passe Admin et prend le nouveau mot de passe.
// Le Manuel des bénévoles sera proposé à la première connexion, comme pour tout le monde.
// =====================================================================

import 'dotenv/config';
import { createInterface } from 'node:readline';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { hashPassword } from '../src/lib/server/hashing.ts';
import { PASSWORD_RULES } from '../src/lib/schemas/password.ts';
import { PHONE_PATTERN } from '../src/lib/schemas/fields.ts';

const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
let muted = false;
// Pendant le mot de passe, rien de ce qui est tapé ne s'affiche
const write = (rl as unknown as { _writeToOutput: (s: string) => void })._writeToOutput.bind(rl);
(rl as unknown as { _writeToOutput: (s: string) => void })._writeToOutput = (s: string) => {
	if (!muted || s.includes('\n') || s.startsWith('\u001b')) write(muted ? '' : s);
};

function ask(question: string, { secret = false, fallback = '' } = {}): Promise<string> {
	const hint = fallback ? ` [${fallback}]` : '';
	return new Promise((resolve) => {
		rl.question(`${question}${hint} : `, (answer) => {
			if (secret) process.stdout.write('\n');
			muted = false;
			resolve(answer.trim() || fallback);
		});
		muted = secret;
	});
}

async function askValid(
	question: string,
	check: (value: string) => string | null,
	options?: { secret?: boolean; fallback?: string }
): Promise<string> {
	for (;;) {
		const value = await ask(question, options);
		const error = check(value);
		if (!error) return value;
		console.log(`  ✗ ${error}`);
	}
}

const required = (label: string) => (v: string) => (v ? null : `${label} obligatoire`);

async function main() {
	console.log('\n👤 Création d’un compte admin\n');

	const firstName = await askValid('Prénom', required('Le prénom'));
	const lastName = await askValid('Nom', required('Le nom'));
	const email = (
		await askValid('Email (pour se connecter)', (v) =>
			/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? null : 'Email invalide'
		)
	).toLowerCase();
	const phone = (
		await askValid('Téléphone', (v) =>
			PHONE_PATTERN.test(v.replace(/[\s.\-()]/g, ''))
				? null
				: 'Numéro invalide (ex. 06 12 34 56 78)'
		)
	).replace(/[\s.\-()]/g, '');
	const address = await askValid('Adresse (rue)', required('L’adresse'));
	const postalCode = await askValid(
		'Code postal',
		(v) => (/^\d{5}$/.test(v) ? null : '5 chiffres'),
		{ fallback: '34000' }
	);
	const city = await askValid('Ville', required('La ville'), { fallback: 'Montpellier' });

	const password = await askValid(
		'Mot de passe (masqué)',
		(v) => PASSWORD_RULES.find((rule) => !rule.test(v))?.message ?? null,
		{ secret: true }
	);
	await askValid(
		'Retape le mot de passe',
		(v) => (v === password ? null : 'Différent du premier'),
		{
			secret: true
		}
	);

	const prisma = new PrismaClient({
		adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL })
	});
	try {
		const hash = await hashPassword(password);
		const existing = await prisma.profil.findFirst({
			where: { OR: [{ email }, { phone }] },
			include: { volunteer: true }
		});

		if (existing && existing.email !== email) {
			throw new Error('Ce téléphone appartient déjà à une autre personne (autre email).');
		}

		if (existing?.volunteer) {
			await prisma.volunteer.update({
				where: { id: existing.volunteer.id },
				data: { role: 'ADMIN', actif: 'ACTIVE', password: hash, resetToken: null }
			});
			console.log(
				`\n✅ ${email} : le compte existait, il est maintenant Admin avec ce mot de passe.`
			);
		} else if (existing) {
			await prisma.volunteer.create({
				data: { role: 'ADMIN', actif: 'ACTIVE', password: hash, profilId: existing.id }
			});
			console.log(`\n✅ ${email} : compte Admin ajouté à la fiche existante.`);
		} else {
			await prisma.volunteer.create({
				data: {
					role: 'ADMIN',
					actif: 'ACTIVE',
					password: hash,
					profil: {
						create: { firstName, lastName, email, phone, address, postalCode, city }
					}
				}
			});
			console.log(`\n✅ Compte Admin créé pour ${email}.`);
		}
		console.log('   Tu peux te connecter sur le site avec cet email et ce mot de passe.\n');
	} finally {
		await prisma.$disconnect();
		rl.close();
	}
}

main().catch((error) => {
	console.error('\n❌', error instanceof Error ? error.message : error);
	rl.close();
	process.exit(1);
});
