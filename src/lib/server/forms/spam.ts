// L'anti-spam des formulaires publics, côté serveur. Deux pièges, sans captcha
// (pas de service tiers ni de cookie, rien à résoudre pour les visiteurs) :
// 1. le « pot de miel » : un champ invisible qu'un humain ne peut pas remplir ;
// 2. le délai : un humain met plusieurs secondes à remplir un formulaire, un robot non.
// Un robot reçoit un faux succès : une erreur lui apprendrait à contourner la protection.

/** En dessous, l'envoi est trop rapide pour un humain (tous les formulaires demandent d'écrire) */
export const MIN_FILL_MS = 3000;

type SpamFields = { website?: string; fillMs?: number };

/** true : un robot. Noté dans les logs (sans données personnelles) pour surveiller les faux positifs */
export function isSpam(data: SpamFields, form: string): boolean {
	const reason = data.website?.trim()
		? 'pot de miel rempli'
		: data.fillMs !== undefined && data.fillMs < MIN_FILL_MS
			? `envoyé en ${data.fillMs} ms`
			: null;
	if (reason) console.warn(`[anti-spam] formulaire « ${form} » écarté : ${reason}`);
	return reason !== null;
}

/** Les données à enregistrer, sans les champs anti-spam */
export function withoutSpamFields<T extends SpamFields>(data: T): Omit<T, 'website' | 'fillMs'> {
	// eslint-disable-next-line @typescript-eslint/no-unused-vars -- on retire ces deux champs
	const { website, fillMs, ...rest } = data;
	return rest;
}
