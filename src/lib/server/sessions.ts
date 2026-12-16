import type { Cookies } from '@sveltejs/kit';
import prisma from '#lib/server/prisma.ts';
import { hashToken } from '#lib/server/hashing.ts';

// 30 jours, prolongés à chaque visite : une bénévole qui vient régulièrement reste connectée ;
// 30 jours sans venir, et il faut se reconnecter
export const SESSION_DURATION_MS = 1000 * 60 * 60 * 24 * 30;
/** On ne prolonge qu'une fois par jour (pas une écriture en base à chaque page) */
const RENEW_AFTER_MS = 1000 * 60 * 60 * 24;

/** Le cookie de session (le jeton en clair, seulement chez la bénévole) */
export function setSessionCookie(cookies: Cookies, token: string, expiresAt: Date) {
	cookies.set('session', token, {
		path: '/',
		httpOnly: true,
		sameSite: 'strict',
		expires: expiresAt
	});
}

/**
 * Connecte une bénévole : une session en base + le cookie.
 * Utilisée par la page de connexion ET la fin de l'inscription (elle arrive connectée).
 * En base, seulement le HACHÉ du jeton : une fuite de la base ne donnerait aucune session.
 */
export async function startSession(cookies: Cookies, volunteerId: string) {
	const token = crypto.randomUUID();
	const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);

	await prisma.session.create({ data: { token: hashToken(token), volunteerId, expiresAt } });
	setSessionCookie(cookies, token, expiresAt);
}

/** La session doit-elle être prolongée ? (dernière prolongation il y a plus d'un jour) */
export function needsRenewal(expiresAt: Date, now = Date.now()): boolean {
	return expiresAt.getTime() - now < SESSION_DURATION_MS - RENEW_AFTER_MS;
}
