// Les transitions de Svelte (fade, fly, slide), qui respectent « Réduire les animations »
// (prefers-reduced-motion) : elles sont en JavaScript, la règle CSS ne les arrête pas.
// S'importent d'ici à la place de 'svelte/transition' (review frontend : réglage respecté en partie).
import { fade as svelteFade, fly as svelteFly, slide as svelteSlide } from 'svelte/transition';
import { MediaQuery } from 'svelte/reactivity';

/** true quand la personne a demandé moins d'animations (réglage du système). Côté serveur : false */
export const reducedMotion = new MediaQuery('prefers-reduced-motion: reduce', false);

/** Mêmes réglages, mais instantané si les animations sont réduites */
function still<P extends { duration?: number; delay?: number }>(params?: P): P | undefined {
	return reducedMotion.current ? ({ ...params, duration: 0, delay: 0 } as P) : params;
}

export const fade: typeof svelteFade = (node, params) => svelteFade(node, still(params));
export const fly: typeof svelteFly = (node, params) => svelteFly(node, still(params));
export const slide: typeof svelteSlide = (node, params) => svelteSlide(node, still(params));
