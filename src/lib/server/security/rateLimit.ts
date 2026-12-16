// Limite de tentatives : contre les robots qui essaient des milliers de mots de passe, ou qui
// font partir des centaines de mails depuis les formulaires publics.
// En mémoire (un seul serveur Node) : remis à zéro à chaque redémarrage, ce qui suffit ici.

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

export type RateLimit = { max: number; windowMs: number };

/** Les limites du site, à un seul endroit */
export const LIMITS = {
	/** Connexion : par adresse email (protège un compte précis) */
	loginEmail: { max: 5, windowMs: 15 * 60_000 },
	/** Connexion : par adresse IP (un robot qui essaie beaucoup de comptes) */
	loginIp: { max: 20, windowMs: 15 * 60_000 },
	/** Mot de passe oublié : par IP et par email (pas de rafale de mails) */
	forgotIp: { max: 5, windowMs: 60 * 60_000 },
	forgotEmail: { max: 3, windowMs: 60 * 60_000 },
	/** Un formulaire public (SOS, adoption, candidature…) : par IP et par formulaire */
	publicForm: { max: 5, windowMs: 60 * 60_000 }
} satisfies Record<string, RateLimit>;

export type RateResult = { ok: true } | { ok: false; retryAfterSec: number };

/** Compte une tentative. ok: false = trop de tentatives, réessayer dans retryAfterSec secondes */
export function hit(key: string, limit: RateLimit, now = Date.now()): RateResult {
	const bucket = buckets.get(key);
	if (!bucket || bucket.resetAt <= now) {
		buckets.set(key, { count: 1, resetAt: now + limit.windowMs });
		return { ok: true };
	}
	bucket.count += 1;
	if (bucket.count > limit.max) {
		return { ok: false, retryAfterSec: Math.ceil((bucket.resetAt - now) / 1000) };
	}
	return { ok: true };
}

/** Efface le compteur (connexion réussie : les erreurs précédentes ne comptent plus) */
export function reset(key: string) {
	buckets.delete(key);
}

/** « 15 min », « 1 h » : pour le message */
export function waitLabel(seconds: number): string {
	const minutes = Math.ceil(seconds / 60);
	return minutes >= 60 ? `${Math.ceil(minutes / 60)} h` : `${minutes} min`;
}

/** Le message d'un formulaire public bloqué, ou null si l'envoi peut passer */
export function publicFormLimit(ip: string, form: string): string | null {
	const result = hit(`form:${form}:${ip}`, LIMITS.publicForm);
	if (result.ok) return null;
	console.warn(`[limite] formulaire « ${form} » : trop d'envois depuis ${ip}`);
	return `Vous avez déjà envoyé plusieurs fois ce formulaire. Réessayez dans ${waitLabel(result.retryAfterSec)}, ou écrivez-nous par email.`;
}

// Ménage toutes les 10 min : les compteurs expirés ne restent pas en mémoire
setInterval(() => {
	const now = Date.now();
	for (const [key, bucket] of buckets) if (bucket.resetAt <= now) buckets.delete(key);
}, 10 * 60_000).unref?.();

/** Pour les tests */
export function clearAll() {
	buckets.clear();
}
