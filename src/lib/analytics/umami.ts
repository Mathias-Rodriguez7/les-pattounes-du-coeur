// Mesure d'audience Umami : sans cookie, anonyme (exemptée de consentement, CNIL).
// Le suivi automatique est coupé (data-auto-track="false") : on compte nous-mêmes chaque page,
// pour ne compter que le site public, et pas les bénévoles connectées.
import { PUBLIC_UMAMI_URL, PUBLIC_UMAMI_WEBSITE_ID } from '$app/env/public';

type Umami = { track: () => void };

/** La mesure est-elle configurée ? (variables vides en local et sur le site de test) */
export const analyticsEnabled = !!PUBLIC_UMAMI_URL && !!PUBLIC_UMAMI_WEBSITE_ID;

export const umamiScript = {
	src: `${PUBLIC_UMAMI_URL.replace(/\/$/, '')}/script.js`,
	websiteId: PUBLIC_UMAMI_WEBSITE_ID
};

// Une page vue avant la fin du chargement du script (le tout premier affichage) : comptée
// dès qu'il est prêt
let pending = false;

function umami(): Umami | undefined {
	return (window as Window & { umami?: Umami }).umami;
}

/** Compte la page affichée */
export function trackPageview() {
	if (!analyticsEnabled) return;
	const tracker = umami();
	if (tracker) tracker.track();
	else pending = true;
}

/** Appelé quand le script d'Umami a fini de charger */
export function onUmamiLoaded() {
	if (!pending) return;
	pending = false;
	umami()?.track();
}
