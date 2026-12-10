// Le regroupement par mois du graphique « Suivi des chats » (accueil). Sans base de données :
// testable, et utilisable côté navigateur pour les totaux d'une période.

/** 36 mois : les vues 1, 2 et 3 ans du graphique */
export const ACTIVITY_MONTHS = 36;

export type ActivityMonth = {
	/** Le 1er du mois, à midi (pas de décalage de jour avec les fuseaux horaires) */
	date: Date;
	cats: number;
	adoptions: number;
	sterilizations: number;
};

type Events = { cats: Date[]; adoptions: Date[]; sterilizations: Date[] };

const monthKey = (date: Date) => date.getFullYear() * 12 + date.getMonth();

/** Les ACTIVITY_MONTHS derniers mois, le plus ancien d'abord, mois vides compris (à 0) */
export function monthlyActivity(events: Events, now: Date = new Date()): ActivityMonth[] {
	const last = monthKey(now);
	const months: ActivityMonth[] = Array.from({ length: ACTIVITY_MONTHS }, (_, i) => {
		const key = last - (ACTIVITY_MONTHS - 1) + i;
		return {
			date: new Date(Math.floor(key / 12), key % 12, 1, 12),
			cats: 0,
			adoptions: 0,
			sterilizations: 0
		};
	});
	const first = last - (ACTIVITY_MONTHS - 1);
	for (const series of ['cats', 'adoptions', 'sterilizations'] as const) {
		for (const date of events[series]) {
			const index = monthKey(date) - first;
			if (index >= 0 && index < ACTIVITY_MONTHS) months[index][series]++;
		}
	}
	return months;
}

/** Les totaux d'une période (la phrase sous le graphique, et son équivalent texte) */
export function activityTotals(months: ActivityMonth[]) {
	return months.reduce(
		(total, month) => ({
			cats: total.cats + month.cats,
			adoptions: total.adoptions + month.adoptions,
			sterilizations: total.sterilizations + month.sterilizations
		}),
		{ cats: 0, adoptions: 0, sterilizations: 0 }
	);
}
