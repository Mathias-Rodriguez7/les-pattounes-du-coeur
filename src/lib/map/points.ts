// Un point de la page Carte : une bénévole, une FA ou un SOS, avec ce qu'il faut pour le
// filtrer, l'afficher dans la liste et dans sa bulle. Partagé entre le serveur et la page.

export type MapLayer = 'volunteer' | 'host' | 'sos';

export interface MapPoint {
	/** Unique sur la carte : « host:<id> » */
	key: string;
	layer: MapLayer;
	/** L'id de la fiche (bénévole, FA, SOS) */
	id: string;
	name: string;
	/** La ligne sous le nom (« FA · Longue durée · disponible ») */
	detail: string;
	/** En pause, arrêté, clos : affiché plus pâle */
	faded: boolean;
	phone: string | null;
	place: string | null;
	/** L'adresse complète (pour la liste des adresses introuvables) */
	fullAddress: string | null;
	latitude: number | null;
	longitude: number | null;
	/** Les valeurs des filtres */
	role?: string;
	actif?: string | null;
	isAvailable?: boolean;
	hostType?: string | null;
	hasCat?: boolean;
	status?: string;
	category?: string | null;
	/** La date d'un SOS (filtre « Période ») */
	date?: string;
}

/**
 * Trois couleurs bien séparées, lisibles sur les parcs (vert), la ville (gris) et l'eau (bleu)
 * du fond de carte, et une icône par couche dans l'épingle (on les reconnaît même sans la
 * couleur). Les tracés des icônes : ceux de Lucide (user, house, triangle-alert).
 */
export const LAYER_META: Record<MapLayer, { label: string; color: string; icon: string }> = {
	volunteer: {
		label: 'Bénévoles',
		color: '#7C3AED',
		icon: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>'
	},
	host: {
		label: "Familles d'accueil",
		color: '#E8590C',
		icon: '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>'
	},
	sos: {
		label: 'SOS',
		color: '#C81E4A',
		icon: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>'
	}
};

/** Le gris des points en pause, arrêtés ou clos */
export const FADED_COLOR = '#9CA3AF';

/**
 * Une épingle (HTML) : la couleur de sa couche et son icône blanche ; grise si en pause, arrêtée
 * ou close. La même sur la carte, dans la liste et dans les pastilles des couches (la légende).
 * Construite seulement à partir des constantes ci-dessus : rien qui vienne de la base.
 */
export function pinHtml(layer: MapLayer, faded = false, size = 26): string {
	const { color, icon } = LAYER_META[layer];
	const fill = faded ? FADED_COLOR : color;
	const iconSize = Math.round(size * 0.54);
	const border = size >= 20 ? 2 : 1.5;
	return `<span style="display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;width:${size}px;height:${size}px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:${fill};border:${border}px solid #fff;box-shadow:0 1px 3px rgba(0,0,0,.3)"><svg viewBox="0 0 24 24" width="${iconSize}" height="${iconSize}" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="transform:rotate(45deg)" aria-hidden="true">${icon}</svg></span>`;
}
