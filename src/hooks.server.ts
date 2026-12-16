import { sequence, type Handle } from '@sveltejs/kit/hooks';
import { redirect } from '@sveltejs/kit';
import { building, dev } from '$app/env';
import {
	S3_BUCKET_PRIVATE,
	S3_BUCKET_PUBLIC,
	S3_FORCE_PATH_STYLE,
	S3_PUBLIC_ENDPOINT,
	SITE_INDEXABLE
} from '$app/env/private';
import { PUBLIC_MEDIA_BASE_URL, PUBLIC_UMAMI_URL } from '$app/env/public';
import {
	addCspSources,
	originOf,
	securityHeaders,
	storageOrigins,
	STORAGE_DIRECTIVES
} from '#lib/server/security/headers.ts';
import prisma from '#lib/server/prisma.ts';
import type { AppUser } from '#lib/types/user.ts';
import { activeBlacklists, isAccountDisabled } from '#lib/server/accountStatus.ts';
import { startCrons } from '#lib/server/cron/index.ts';
import { hashToken } from '#lib/server/hashing.ts';
import { needsRenewal, SESSION_DURATION_MS, setSessionCookie } from '#lib/server/sessions.ts';

// Lance les crons une seule fois au démarrage du serveur (pas pendant le build)
if (!building) startCrons();

// Transforme un volontaire Prisma en AppUser (ne garde que les champs utiles)
// Renvoie null si le profil n'existe pas
function toAppUser(volunteer: {
	id: string;
	role: AppUser['role'];
	profil: AppUser['profil'] | null;
}): AppUser | null {
	if (!volunteer.profil) return null;
	return {
		id: volunteer.id,
		role: volunteer.role,
		profil: {
			firstName: volunteer.profil.firstName,
			lastName: volunteer.profil.lastName,
			email: volunteer.profil.email
		}
	};
}

// Session : exécuté à CHAQUE requête, avant le rendu de la page ou l'exécution d'une action
const handleSession: Handle = async ({ event, resolve }) => {
	// 1. Par défaut, aucun utilisateur connecté
	event.locals.user = null;

	// 2. Lecture du cookie de session
	const token = event.cookies.get('session');
	// Pas de cookie → visiteur anonyme, on laisse passer
	if (!token) return resolve(event);

	// 3. Recherche de la session en base (par le haché du jeton), avec la bénévole et son profil
	const tokenHash = hashToken(token);
	const session = await prisma.session.findUnique({
		where: { token: tokenHash },
		include: {
			volunteer: {
				include: {
					profil: { include: { blacklists: activeBlacklists } }
				}
			}
		}
	});

	// 4. Session inexistante ou expirée → nettoyage et visiteur anonyme
	if (!session || session.expiresAt < new Date() || isAccountDisabled(session.volunteer)) {
		// Supprime la session expirée en base
		if (session) await prisma.session.delete({ where: { token: tokenHash } });
		// Supprime le cookie côté navigateur
		event.cookies.delete('session', { path: '/' });
		return resolve(event);
	}

	// 5. Session valide → on expose l'utilisateur dans event.locals
	// Accessible ensuite dans les +page.server.ts via locals.user
	event.locals.user = toAppUser(session.volunteer);

	// 6. Elle revient : la session repart pour 30 jours (au plus une fois par jour)
	if (needsRenewal(session.expiresAt)) {
		const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);
		await prisma.session.update({ where: { token: tokenHash }, data: { expiresAt } });
		setSessionCookie(event.cookies, token, expiresAt);
	}

	// 7. Passe la main à SvelteKit pour la suite du traitement
	return resolve(event);
};

// =====================================================================
// SÉCURITÉ : en-têtes posés sur TOUTES les réponses (pages, API, erreurs)
// =====================================================================

// Le stockage des médias change selon l'environnement (RustFS en local, R2 en prod) : ses adresses
// ne sont connues qu'au démarrage, on les ajoute à la CSP écrite dans vite.config.ts
const mediaOrigins = storageOrigins({
	publicBaseUrl: PUBLIC_MEDIA_BASE_URL,
	signedEndpoint: S3_PUBLIC_ENDPOINT,
	forcePathStyle: S3_FORCE_PATH_STYLE,
	buckets: [S3_BUCKET_PUBLIC, S3_BUCKET_PRIVATE]
});

// Umami (mesure d'audience) : son script et l'envoi des visites, s'il est configuré
const analyticsOrigin = originOf(PUBLIC_UMAMI_URL);
const ANALYTICS_DIRECTIVES = ['script-src', 'connect-src'];

const headers: Record<string, string> = {
	...securityHeaders({ https: !dev }),
	// Site de test (et local) : jamais dans Google, même si un lien vers lui traîne quelque part
	...(SITE_INDEXABLE ? {} : { 'X-Robots-Tag': 'noindex, nofollow' })
};

const handleSecurity: Handle = async ({ event, resolve }) => {
	const response = await resolve(event);

	try {
		for (const [name, value] of Object.entries(headers)) {
			// Une réponse peut déjà avoir le sien (fichier servi par une route) : on ne l'écrase pas
			if (!response.headers.has(name)) response.headers.set(name, value);
		}

		// La CSP n'est posée par SvelteKit que sur les pages : on y ajoute les adresses du stockage
		for (const name of ['content-security-policy', 'content-security-policy-report-only']) {
			const policy = response.headers.get(name);
			if (!policy) continue;
			let full = addCspSources(policy, STORAGE_DIRECTIVES, mediaOrigins);
			if (analyticsOrigin) full = addCspSources(full, ANALYTICS_DIRECTIVES, [analyticsOrigin]);
			response.headers.set(name, full);
		}
	} catch {
		// Réponse aux en-têtes figés (un fetch relayé tel quel) : on la laisse passer sans y toucher
	}

	return response;
};

// Le dashboard : connectée obligatoirement, pour TOUTES ses pages (une future page qui oublierait
// requireUser ne serait pas ouverte pour autant). Les droits par rôle restent dans chaque page
const handleGuard: Handle = async ({ event, resolve }) => {
	if (event.url.pathname.startsWith('/dashboard') && !event.locals.user) {
		redirect(303, '/login');
	}
	return resolve(event);
};

// La sécurité d'abord : elle enveloppe tout le reste, y compris les retours anticipés de la session
export const handle = sequence(handleSecurity, handleSession, handleGuard);
