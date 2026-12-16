// En-têtes de sécurité HTTP, posés sur toutes les réponses par hooks.server.ts.
// La CSP elle-même est déclarée dans vite.config.ts (SvelteKit y ajoute ses nonces) ;
// ici, on la complète avec les adresses connues seulement au démarrage (stockage des médias).

/** Les en-têtes simples : identiques pour toutes les réponses */
export function securityHeaders({ https }: { https: boolean }): Record<string, string> {
	const headers: Record<string, string> = {
		// Le navigateur ne « devine » pas le type d'un fichier : un fichier téléversé reste un fichier
		'X-Content-Type-Options': 'nosniff',
		// Les autres sites ne voient que notre domaine, jamais l'adresse complète (jetons d'invitation…)
		'Referrer-Policy': 'strict-origin-when-cross-origin',
		// Personne ne peut afficher le site dans une iframe (clickjacking). Doublé par frame-ancestors
		'X-Frame-Options': 'DENY',
		// Ce que le site n'utilise pas est coupé ; la position reste permise (« Je suis à côté » du SOS)
		'Permissions-Policy': 'camera=(), microphone=(), payment=(), usb=(), geolocation=(self)'
	};
	// HTTPS obligatoire pendant 1 an : seulement en prod (en local, le site est en HTTP)
	if (https) headers['Strict-Transport-Security'] = 'max-age=31536000';
	return headers;
}

/**
 * Ajoute des sources à certaines directives d'une politique CSP déjà écrite.
 * Une directive absente est laissée absente (elle retombe sur default-src).
 *   addCspSources("img-src 'self'; script-src 'self'", ['img-src'], ['https://media.ex'])
 *   → "img-src 'self' https://media.ex; script-src 'self'"
 */
export function addCspSources(policy: string, directives: string[], sources: string[]): string {
	if (sources.length === 0) return policy;
	return policy
		.split(';')
		.map((part) => part.trim())
		.filter(Boolean)
		.map((part) => {
			const name = part.split(/\s+/)[0];
			if (!directives.includes(name)) return part;
			const missing = sources.filter((source) => !part.split(/\s+/).includes(source));
			return missing.length ? `${part} ${missing.join(' ')}` : part;
		})
		.join('; ');
}

/** L'origine d'une adresse (« https://stats.exemple.fr »), ou null si elle est vide ou invalide */
export function originOf(url?: string): string | null {
	if (!url) return null;
	try {
		return new URL(url).origin;
	} catch {
		return null;
	}
}

/** Les directives qui chargent des fichiers du stockage : photos, vidéos, PDF, envois signés */
export const STORAGE_DIRECTIVES = [
	'img-src',
	'media-src',
	'object-src',
	'frame-src',
	'connect-src'
];

/**
 * Les origines que le NAVIGATEUR contacte pour les fichiers : l'adresse publique des médias, et
 * celle des URLs signées (en « virtual-hosted » chez R2/AWS, le nom du bucket est dans le domaine).
 */
export function storageOrigins(config: {
	publicBaseUrl?: string;
	signedEndpoint?: string;
	forcePathStyle: boolean;
	buckets: string[];
}): string[] {
	const origins = new Set<string>();
	const origin = (url?: string) => {
		if (!url) return null;
		try {
			return new URL(url);
		} catch {
			return null;
		}
	};

	const media = origin(config.publicBaseUrl);
	if (media) origins.add(media.origin);

	const signer = origin(config.signedEndpoint);
	if (signer) {
		if (config.forcePathStyle) origins.add(signer.origin);
		else
			for (const bucket of config.buckets)
				origins.add(`${signer.protocol}//${bucket}.${signer.host}`);
	}
	return [...origins];
}
