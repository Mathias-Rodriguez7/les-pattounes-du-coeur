import { tick, untrack } from 'svelte';
import { page } from '$app/state';
import { goto } from '$app/navigation';
import { ENTITY_PARAM } from './entityPages.ts';

// =====================================================================
// Navigation entre les fiches : un nom cliquable ouvre la page du chat, de la bénévole
// ou de la FA, AVEC son panneau ouvert. L'élément voulu passe dans l'adresse : ?id=…
// =====================================================================

// La page de chaque fiche : dans entityPages.ts (le serveur s'en sert aussi)
export { ENTITY_PAGES, ENTITY_PARAM, type EntityKind } from './entityPages.ts';

/**
 * L'adresse affichée en ce moment. Depuis SvelteKit 3, un changement d'adresse « shallow »
 * (goto(…, { shallow: true })) ne met PAS à jour page.url : elle reste celle du dernier vrai
 * chargement, et la nouvelle est dans page.shallow.url. Partir de page.url ferait perdre les
 * changements précédents (et takeNewParam reverrait « ?nouveau=1 » sans fin : page figée).
 * untrack : appelée dans un effet, elle ne doit pas le relancer à chaque changement d'adresse
 */
export function currentUrl(): typeof page.url {
	return untrack(() => page.shallow?.url ?? page.url);
}

/** L'élément demandé par l'adresse (?id=…), ou null */
export function linkedId(): string | null {
	return page.url.searchParams.get(ENTITY_PARAM);
}

/**
 * Garde la ligne choisie dans l'adresse, SANS recharger la page (« shallow routing »).
 * Ainsi, après un clic sur un nom, le bouton « Retour » rouvre le bon panneau.
 */
export function rememberSelection(id: string | null) {
	// page.url est en lecture seule (SK3) : on modifie une copie
	const current = currentUrl();
	const url = new URL(current.href);
	if (id) url.searchParams.set(ENTITY_PARAM, id);
	else url.searchParams.delete(ENTITY_PARAM);
	if (url.href === current.href) return;

	// Même page, seul le « ?id » change : resolve() n'a rien à vérifier ici
	// eslint-disable-next-line svelte/no-navigation-without-resolve
	void goto(url, { state: { ...page.state }, shallow: true, replace: true });
}

/** Fait défiler la liste jusqu'à la ligne (elle porte data-row-id) */
export async function scrollToRow(id: string) {
	await tick();
	document
		.querySelector(`[data-row-id="${CSS.escape(id)}"]`)
		?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

// =====================================================================
// « Créer » depuis le dashboard : la page s'ouvre avec son formulaire de création (?nouveau=1)
// =====================================================================

/** Le paramètre qui demande d'ouvrir le formulaire de création */
export const NEW_PARAM = 'nouveau';

/**
 * L'adresse demande-t-elle d'ouvrir le formulaire de création ? Si oui, on retire le
 * paramètre (un rechargement de la page ne le rouvrira pas). À appeler dans afterNavigate :
 * le changement d'adresse sans navigation n'est pas permis avant la fin du premier chargement.
 */
export function takeNewParam(): boolean {
	// L'adresse affichée, pas page.url : après ce goto (shallow), afterNavigate est rappelé et
	// page.url a toujours « ?nouveau=1 » (la cause du gel des actions rapides, signalement n°27)
	const current = currentUrl();
	if (!current.searchParams.has(NEW_PARAM)) return false;
	const url = new URL(current.href);
	url.searchParams.delete(NEW_PARAM);
	// Même page, seul le paramètre change : resolve() n'a rien à vérifier ici
	// eslint-disable-next-line svelte/no-navigation-without-resolve
	void goto(url, { state: { ...page.state }, shallow: true, replace: true });
	return true;
}
