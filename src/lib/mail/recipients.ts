// =====================================================================
// À QUI PART VRAIMENT UN MAIL ? (le filtre de la phase de test)
// Sur le site de test, les données sont fausses : un mail ne doit pas partir chez un inconnu.
// Quand MAIL_REDIRECT_TO est rempli, seuls les destinataires « autorisés » reçoivent le mail ;
// les autres sont redirigés vers MAIL_REDIRECT_TO (avec le vrai destinataire dans le sujet).
// En production, MAIL_REDIRECT_TO est vide : tout part normalement.
// =====================================================================

/** Les domaines des fausses données (seed, exemples) : un vrai mail n'y part JAMAIS */
const FAKE_DOMAINS = new Set([
	'test.com',
	'example.com',
	'example.fr',
	'example.org',
	'example.net',
	'exemple.fr',
	'exemple.com'
]);

/** Les extensions réservées aux tests (RFC 2606) ou au réseau local */
const FAKE_TLDS = ['.test', '.example', '.invalid', '.localhost', '.local'];

/** « Jean@Exemple.FR » → « jean@exemple.fr » : les adresses se comparent sans majuscules */
export function normalizeEmail(email: string) {
	return email.trim().toLowerCase();
}

/** Une adresse des fausses données ? (seed : prenom.nom1@test.com, exemples : @example.com…) */
export function isFakeAddress(email: string) {
	const domain = normalizeEmail(email).split('@').pop() ?? '';
	return FAKE_DOMAINS.has(domain) || FAKE_TLDS.some((tld) => domain.endsWith(tld));
}

export type MailRoute =
	/** Le mail part au destinataire prévu */
	| { kind: 'send'; to: string }
	/** Le mail part à `to` (la boîte de test), `original` est le destinataire prévu */
	| { kind: 'redirect'; to: string; original: string };

/**
 * Décide où part le mail.
 * - pas de redirection configurée (production, développement avec Mailpit) : il part ;
 * - destinataire autorisé (compte, invitation, association) et adresse réelle : il part ;
 * - sinon : il part à la boîte de test.
 */
export function routeRecipient({
	to,
	redirectTo,
	allowed
}: {
	to: string;
	redirectTo: string;
	allowed: boolean;
}): MailRoute {
	if (!redirectTo) return { kind: 'send', to };
	if (allowed && !isFakeAddress(to)) return { kind: 'send', to };
	return { kind: 'redirect', to: redirectTo, original: to };
}

/** Ce qu'on ajoute à un mail redirigé : on voit tout de suite à qui il était destiné */
export function redirectNotice(original: string) {
	const text = `🧪 Site de test : ce mail était destiné à ${original}. Il a été redirigé ici.`;
	return {
		subject: `[Test → ${original}] `,
		text: `${text}\n${'─'.repeat(40)}\n\n`,
		html: `<p style="margin:0 0 16px;padding:10px 14px;border-radius:8px;background:#fef3c7;color:#78350f;font-size:14px"><strong>${text
			.replaceAll('&', '&amp;')
			.replaceAll('<', '&lt;')
			.replaceAll('>', '&gt;')}</strong></p>`
	};
}
