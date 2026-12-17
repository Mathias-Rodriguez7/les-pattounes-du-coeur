// Le brouillon d'un formulaire public : ce que la personne a tapé est gardé dans l'onglet
// (sessionStorage) pendant la saisie. Une page rechargée ou un retour arrière ne fait plus tout
// perdre ; l'onglet fermé, le brouillon disparaît (rien ne reste sur un ordinateur partagé).
// Effacé à l'envoi réussi.
import { onMount } from 'svelte';
import { get, type Writable } from 'svelte/store';
import { toast } from 'svelte-sonner';

/** Jamais gardés : l'anti-spam (champ piège, temps de saisie) */
const NEVER_KEPT = ['website', 'fillMs'];

const storageKey = (name: string) => `brouillon:${name}`;

/** Ce qui vaut la peine d'être gardé : les champs autres que l'anti-spam */
export function draftValues(data: Record<string, unknown>): Record<string, unknown> {
	return Object.fromEntries(Object.entries(data).filter(([key]) => !NEVER_KEPT.includes(key)));
}

/** Le brouillon remis dans le formulaire : seulement les champs que le formulaire connaît */
export function mergeDraft<T extends Record<string, unknown>>(
	current: T,
	draft: Record<string, unknown>
): T {
	const merged: Record<string, unknown> = { ...current };
	for (const [key, value] of Object.entries(draft)) {
		if (key in current && !NEVER_KEPT.includes(key)) merged[key] = value;
	}
	return merged as T;
}

function storage(): Storage | null {
	try {
		return window.sessionStorage;
	} catch {
		return null; // navigation privée stricte, stockage bloqué : pas de brouillon, rien ne casse
	}
}

/**
 * À appeler dans le <script> d'un formulaire (superForm).
 * onRestore : remettre ce que le formulaire garde à part (la date d'un DatePicker…).
 * Renvoie clear(), à appeler quand l'envoi a réussi.
 */
export function keepDraft<T extends Record<string, unknown>>(
	name: string,
	formData: Writable<T>,
	onRestore?: (data: T) => void
) {
	let initial = '';
	let timer: ReturnType<typeof setTimeout> | undefined;

	onMount(() => {
		const store = storage();
		if (!store) return;
		initial = JSON.stringify(draftValues(get(formData)));

		// 1. Un brouillon de cet onglet : on le remet
		const saved = store.getItem(storageKey(name));
		if (saved) {
			try {
				const merged = mergeDraft(get(formData), JSON.parse(saved));
				formData.set(merged);
				onRestore?.(merged);
				toast.info('Nous avons gardé ce que vous aviez commencé à saisir.');
			} catch {
				store.removeItem(storageKey(name));
			}
		}

		// 2. Chaque modification est gardée (au plus 2 fois par seconde)
		const unsubscribe = formData.subscribe((data) => {
			clearTimeout(timer);
			timer = setTimeout(() => {
				const json = JSON.stringify(draftValues(data));
				// Rien de tapé (ou formulaire remis à zéro) : pas de brouillon
				if (json === initial) store.removeItem(storageKey(name));
				else store.setItem(storageKey(name), json);
			}, 500);
		});
		return () => {
			clearTimeout(timer);
			unsubscribe();
		};
	});

	return {
		/** Envoi réussi : le brouillon n'a plus lieu d'être */
		clear() {
			// Une sauvegarde en attente (frappe juste avant l'envoi) ne doit pas le recréer
			clearTimeout(timer);
			storage()?.removeItem(storageKey(name));
		}
	};
}
