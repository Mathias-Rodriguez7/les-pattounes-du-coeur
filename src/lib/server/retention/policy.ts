// Les règles de conservation des données (RGPD), sans base de données : testables seules.
// Les durées sont celles annoncées sur la page Confidentialité (constants/legal.ts → TREATMENTS) :
// si l'une change, changer les deux.

/** Les durées, en années */
export const RETENTION_YEARS = {
	/** Demandes d'adoption, candidatures FA et bénévole : après la décision (ou le dernier échange) */
	application: 2,
	/** Demandes de partenariat */
	colab: 3,
	/** Coordonnées des personnes qui ont fait un signalement SOS : après la clôture */
	sosReporter: 1,
	/** Le nom de la bénévole qui a traité un SOS (gardé après son départ) */
	sosHandlerName: 5,
	/** Adoptants : après la fin du suivi du chat (décès, ou retour à l'association) */
	adopter: 15,
	/** Familles d'accueil : après l'arrêt */
	host: 5,
	/** Blacklist : après la DERNIÈRE inscription de la personne (un nouvel incident prolonge) */
	blacklist: 20
} as const;

/** La date « il y a N ans » : ce qui s'est terminé avant elle a dépassé sa durée */
export function yearsBefore(now: Date, years: number): Date {
	const date = new Date(now);
	date.setFullYear(date.getFullYear() - years);
	return date;
}

/** Une date est-elle dépassée de N ans ? (null : la durée n'a pas encore commencé) */
export function isExpired(start: Date | null | undefined, years: number, now: Date): boolean {
	return !!start && start <= yearsBefore(now, years);
}

type AdoptionForRetention = {
	status: 'TRIAL' | 'FINAL' | 'CANCELLED';
	endDate: Date | null;
	cat: { status: string; diedAt: Date | null };
};

/**
 * Quand le suivi de ce chat par l'association s'est-il terminé ?
 * Retour du chat (adoption annulée) : sa date de retour. Chat décédé : son décès.
 * null : le chat est toujours suivi, la durée ne court pas encore.
 */
export function followUpEnd(adoption: AdoptionForRetention): Date | null {
	if (adoption.status === 'CANCELLED') return adoption.endDate;
	if (adoption.cat.status === 'DEAD') return adoption.cat.diedAt;
	return null;
}

export type ProfileForRetention = {
	/** Bénévole en activité : jamais anonymisée (son départ efface déjà son compte) */
	isVolunteer: boolean;
	host: { actif: string | null; stoppedAt: Date | null } | null;
	adoptions: AdoptionForRetention[];
	/** Inscrite sur la blacklist : c'est la règle de la blacklist qui décide */
	isBlacklisted: boolean;
	/** Dernière modification : pour une fiche qui n'a plus aucun rôle */
	updatedAt: Date;
};

/**
 * La personne peut-elle être anonymisée ? Il faut que TOUTES ses places dans l'association
 * aient dépassé leur durée : une FA arrêtée depuis 6 ans mais adoptante d'un chat encore suivi
 * reste connue.
 */
export function canAnonymizeProfile(profile: ProfileForRetention, now: Date): boolean {
	if (profile.isVolunteer || profile.isBlacklisted) return false;

	if (profile.host) {
		if (profile.host.actif !== 'STOP') return false;
		if (!isExpired(profile.host.stoppedAt, RETENTION_YEARS.host, now)) return false;
	}

	for (const adoption of profile.adoptions) {
		if (!isExpired(followUpEnd(adoption), RETENTION_YEARS.adopter, now)) return false;
	}

	// Plus aucun rôle (cas rare : reste d'une ancienne saisie) : 5 ans sans modification
	if (!profile.host && profile.adoptions.length === 0) {
		return isExpired(profile.updatedAt, RETENTION_YEARS.host, now);
	}
	return true;
}

/** Une demande (adoption, FA, bénévole, partenariat) a-t-elle dépassé sa durée ? */
export function isApplicationExpired(
	form: { type: string; decidedAt: Date | null; updatedAt: Date },
	now: Date
): boolean {
	const years = form.type === 'COLAB' ? RETENTION_YEARS.colab : RETENTION_YEARS.application;
	// Le dernier échange : la décision, sinon la dernière modification (demande jamais tranchée)
	return isExpired(form.decidedAt ?? form.updatedAt, years, now);
}

/** Les valeurs qui remplacent l'identité d'une personne anonymisée (email et tél. restent uniques) */
export const ANONYMOUS_DOMAIN = 'anonyme.invalid';

export function anonymousProfile(id: string) {
	const compact = id.replaceAll('-', '');
	return {
		firstName: 'Personne',
		lastName: 'anonymisée',
		email: `${compact}@${ANONYMOUS_DOMAIN}`,
		phone: `anon-${compact.slice(0, 15)}`,
		address: '',
		birthDate: null
	};
}

export const isAnonymousEmail = (email: string | null) =>
	!!email && email.endsWith(`@${ANONYMOUS_DOMAIN}`);
