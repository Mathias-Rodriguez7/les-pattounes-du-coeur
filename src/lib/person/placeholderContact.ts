// =====================================================================
// COORDONNÉES PROVISOIRES
// La base exige un téléphone et un email uniques pour chaque personne. Une FA reprise des
// anciens Sheets sans l'un des deux reçoit une valeur provisoire, reconnaissable ici :
//   - email : « fa-dupont-marie@a-completer.invalid » (.invalid : ne peut exister nulle part)
//   - téléphone : « 0000000012 » (un vrai numéro a un chiffre de 1 à 9 après le 0)
// Le site ne les affiche jamais : il dit « à compléter », n'envoie aucun mail à ces adresses
// et crée une tâche « Compléter les coordonnées » (F6).
// =====================================================================

export const PLACEHOLDER_EMAIL_DOMAIN = 'a-completer.invalid';
export const PLACEHOLDER_PHONE_PREFIX = '0000';

/** Un email provisoire, toujours le même pour un même nom (l'import reste rejouable) */
export function placeholderEmail(name: string): string {
	const slug = name
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '')
		.slice(0, 60);
	return `fa-${slug || 'sans-nom'}@${PLACEHOLDER_EMAIL_DOMAIN}`;
}

/** Le n-ième téléphone provisoire : 0000000001, 0000000002… */
export function placeholderPhone(n: number): string {
	return PLACEHOLDER_PHONE_PREFIX + String(n).padStart(6, '0');
}

export function isPlaceholderEmail(email: string | null | undefined): boolean {
	return !!email && email.toLowerCase().endsWith(`@${PLACEHOLDER_EMAIL_DOMAIN}`);
}

export function isPlaceholderPhone(phone: string | null | undefined): boolean {
	return !!phone && phone.startsWith(PLACEHOLDER_PHONE_PREFIX);
}

/** Ce qu'il manque à une personne : [], ['phone'], ['email'] ou les deux */
export function missingContact(profil: {
	phone: string | null | undefined;
	email: string | null | undefined;
}): ('phone' | 'email')[] {
	return [
		...(isPlaceholderPhone(profil.phone) ? (['phone'] as const) : []),
		...(isPlaceholderEmail(profil.email) ? (['email'] as const) : [])
	];
}

/** « téléphone », « email » ou « téléphone et email » */
export function missingContactLabel(missing: ('phone' | 'email')[]): string {
	return missing.map((m) => (m === 'phone' ? 'téléphone' : 'email')).join(' et ');
}

/** La valeur à montrer : une coordonnée provisoire devient null (« à compléter ») */
export const realPhone = (phone: string | null | undefined) =>
	isPlaceholderPhone(phone) ? null : (phone ?? null);
export const realEmail = (email: string | null | undefined) =>
	isPlaceholderEmail(email) ? null : (email ?? null);

/** Pour une requête Prisma : les profils qui ont au moins une coordonnée provisoire */
export const placeholderContactWhere = {
	OR: [
		{ email: { endsWith: `@${PLACEHOLDER_EMAIL_DOMAIN}` } },
		{ phone: { startsWith: PLACEHOLDER_PHONE_PREFIX } }
	]
};
