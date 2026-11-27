// Le départ d'une bénévole : ce qui est rendu à l'association, et à qui. Sans base de données
// (testé à part) : departure.ts (serveur) lit les données, appelle planDeparture, puis l'applique.

/** Un élément rendu, tel qu'il s'affiche dans l'avis du dashboard et le mail aux admins */
export type NoticeItem = {
	kind: 'cat' | 'sos' | 'form';
	id: string;
	/** « Mistigri », « SOS Rue de la Loge », « Candidature FA · Marie D. » */
	label: string;
	/** Ce qu'il devient : « sans bénévole », « repris par Léa G. », « à assigner » */
	note: string;
	/** À traiter en premier (une adoption à l'essai sans bénévole) */
	priority?: boolean;
};

export type DepartureSource = {
	isAdmin: boolean;
	/** Le nombre d'admins, elle comprise */
	adminCount: number;
	cats: { id: string; label: string; otherVolunteers: string[]; inTrial: boolean }[];
	/** Les SOS en cours qu'elle traite ; ses renforts, dans l'ordre d'arrivée */
	sos: { id: string; label: string; helpers: { id: string; name: string }[] }[];
	/** Les demandes ouvertes qu'elle suit ; les autres personnes qui les suivent */
	forms: { id: string; label: string; others: { id: string; name: string }[] }[];
};

export type DeparturePlan =
	| { ok: false; blocked: string }
	| {
			ok: true;
			blocked: null;
			items: NoticeItem[];
			/** Le SOS → la renfort qui le reprend (absent : retour dans le pool) */
			sosTakers: Record<string, string>;
			/** La demande → la personne qui en devient responsable (absent : à assigner) */
			formTakers: Record<string, string>;
			counts: { cats: number; sos: number; forms: number };
	  };

export const LAST_ADMIN_MESSAGE =
	'Vous êtes la seule admin : nommez une autre admin avant de supprimer votre compte.';

/** « Léa G. et Anne P. » */
const names = (list: string[]) =>
	list.length <= 1 ? (list[0] ?? '') : `${list.slice(0, -1).join(', ')} et ${list.at(-1)}`;

export function planDeparture(source: DepartureSource): DeparturePlan {
	// La dernière admin ne part pas : plus personne ne gérerait l'outil
	if (source.isAdmin && source.adminCount <= 1) return { ok: false, blocked: LAST_ADMIN_MESSAGE };

	const items: NoticeItem[] = [];
	const sosTakers: Record<string, string> = {};
	const formTakers: Record<string, string> = {};

	for (const cat of source.cats) {
		const alone = cat.otherVolunteers.length === 0;
		const follow = alone ? 'sans bénévole' : `toujours suivi par ${names(cat.otherVolunteers)}`;
		items.push({
			kind: 'cat',
			id: cat.id,
			label: cat.label,
			note: cat.inTrial ? `adoption à l'essai, ${follow}` : follow,
			priority: cat.inTrial && alone
		});
	}

	for (const sos of source.sos) {
		const taker = sos.helpers[0];
		if (taker) sosTakers[sos.id] = taker.id;
		items.push({
			kind: 'sos',
			id: sos.id,
			label: `SOS ${sos.label}`,
			note: taker
				? `repris par ${taker.name} (elle était en renfort)`
				: 'de retour dans le pool « À prendre »'
		});
	}

	for (const form of source.forms) {
		const taker = form.others[0];
		if (taker) formTakers[form.id] = taker.id;
		items.push({
			kind: 'form',
			id: form.id,
			label: form.label,
			note: taker ? `toujours suivie par ${names(form.others.map((o) => o.name))}` : 'à assigner'
		});
	}

	// Les priorités d'abord, puis l'ordre chats → SOS → demandes
	items.sort((a, b) => Number(!!b.priority) - Number(!!a.priority));

	return {
		ok: true,
		blocked: null,
		items,
		sosTakers,
		formTakers,
		counts: { cats: source.cats.length, sos: source.sos.length, forms: source.forms.length }
	};
}

/** « 3 chats, 1 SOS et 2 demandes » (rien : « rien ») */
export function countsText(counts: { cats: number; sos: number; forms: number }): string {
	const parts = [
		counts.cats ? `${counts.cats} chat${counts.cats > 1 ? 's' : ''}` : null,
		counts.sos ? `${counts.sos} SOS` : null,
		counts.forms ? `${counts.forms} demande${counts.forms > 1 ? 's' : ''}` : null
	].filter((part): part is string => !!part);
	return parts.length ? names(parts) : 'rien';
}
