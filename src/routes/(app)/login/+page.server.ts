import { fail, redirect } from '@sveltejs/kit';
import { hashPassword, verifyPassword } from '#lib/server/hashing.ts';
import { hit, LIMITS, reset, waitLabel } from '#lib/server/security/rateLimit.ts';
import prisma from '#lib/server/prisma.ts';
import { activeBlacklists, isAccountDisabled } from '#lib/server/accountStatus.ts';
import { startSession } from '#lib/server/sessions.ts';

// Un mot de passe haché « factice » : vérifié quand le compte n'existe pas, pour que la réponse
// prenne le même temps (sinon, la rapidité trahirait qu'un email n'est pas inscrit).
// Calculé à la PREMIÈRE connexion, jamais au chargement du fichier : pendant le build, SvelteKit
// importe ce module pour analyser les routes, et un calcul argon2 (module natif) lancé à ce
// moment-là fait planter le build (« Napi::Error », SIGABRT)
let dummyHash: Promise<string> | null = null;
const getDummyHash = () => (dummyHash ??= hashPassword('pas-un-vrai-mot-de-passe'));

export const actions = {
	default: async ({ request, cookies, getClientAddress }) => {
		const form = await request.formData();

		const email = form.get('email')?.toString().trim().toLowerCase();
		const password = form.get('password')?.toString();

		if (!email || !password) {
			return fail(400, { error: 'Veuillez remplir tous les champs.' });
		}

		// Trop d'essais (ce compte, ou cette connexion) : on arrête là, sans vérifier le mot de passe
		const ip = getClientAddress();
		for (const result of [
			hit(`login:email:${email}`, LIMITS.loginEmail),
			hit(`login:ip:${ip}`, LIMITS.loginIp)
		]) {
			if (!result.ok) {
				console.warn(`[limite] connexion bloquée (${email}, ${ip})`);
				return fail(429, {
					error: `Trop de tentatives. Réessayez dans ${waitLabel(result.retryAfterSec)}.`
				});
			}
		}

		const volunteer = await prisma.volunteer.findFirst({
			where: {
				profil: {
					email
				}
			},
			// Seul endroit où le mot de passe chiffré est lu : pour le comparer
			omit: { password: false },
			include: {
				profil: {
					include: { blacklists: activeBlacklists }
				}
			}
		});

		if (!volunteer) {
			await verifyPassword(await getDummyHash(), password);
			return fail(400, { error: 'Email ou mot de passe incorrect.' });
		}

		const valid = await verifyPassword(volunteer.password, password);

		if (!valid) {
			return fail(400, { error: 'Email ou mot de passe incorrect.' });
		}

		if (isAccountDisabled(volunteer)) {
			return fail(403, { error: 'Votre compte est désactivé. Contactez l’association.' });
		}

		// Connectée : ses erreurs précédentes ne comptent plus
		reset(`login:email:${email}`);
		await startSession(cookies, volunteer.id);

		throw redirect(303, '/dashboard');
	}
};
