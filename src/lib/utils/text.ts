/**
 * Un texte prêt à comparer dans une recherche : minuscules et sans accents.
 * « Câline » et « caline » donnent tous deux « caline » (review frontend : la recherche
 * dépendait des accents).
 */
export function foldText(text: string | null | undefined): string {
	return (text ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}
