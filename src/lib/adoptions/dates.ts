// =====================================================================
// LA DATE D'UNE ADOPTION
// Le jour où le chat part chez l'adoptant, choisi dans le formulaire (aujourd'hui par défaut).
// C'est elle que comptent le graphique et les statistiques, et la période d'essai part d'elle.
// Les dates sont des jours « AAAA-MM-JJ », à minuit UTC (le format des colonnes @db.Date).
// =====================================================================

/** Aujourd'hui à Paris : « 2026-12-29 » */
export function todayDay(): string {
	return new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Paris' });
}

/** « 2026-12-29 » → la date à minuit UTC */
export function dayToDate(day: string): Date {
	return new Date(`${day}T00:00:00.000Z`);
}

/** Une date → « 2026-12-29 » (son jour UTC : pour une colonne @db.Date) */
export function dateToDay(date: Date): string {
	return date.toISOString().slice(0, 10);
}

/**
 * La fin de la période d'essai : la date d'adoption + n mois.
 * Un 31 janvier + 1 mois donne le dernier jour de février (pas le 3 mars).
 */
export function trialEndFrom(adoptedAt: string, months: number): Date {
	const start = dayToDate(adoptedAt);
	const year = start.getUTCFullYear();
	const month = start.getUTCMonth() + months;
	const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
	return new Date(Date.UTC(year, month, Math.min(start.getUTCDate(), lastDay)));
}

/** La période d'essai est déjà finie (une adoption ancienne, saisie après coup) */
export function isTrialOver(adoptedAt: string, months: number, today = todayDay()): boolean {
	return dateToDay(trialEndFrom(adoptedAt, months)) <= today;
}
