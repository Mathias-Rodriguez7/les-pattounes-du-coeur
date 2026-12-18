// La largeur et les marges des pages du site public : les mêmes partout (1 400 px au plus,
// centré). Une nouvelle page reprend ces classes au lieu d'inventer les siennes.

/** Le conteneur extérieur : les marges autour du contenu (16 px sur téléphone, 32 px au-delà) */
export const PAGE_OUTER = 'flex justify-center px-4 py-8 sm:px-8';

/** Le contenu : 1 400 px au plus (max-w-350 = 87,5rem), centré */
export const PAGE_INNER = 'mx-auto w-full max-w-350';

/**
 * Une section pleine largeur (fond coloré de l'accueil) dont le CONTENU s'aligne sur les autres
 * pages : la marge grandit pour garder 1 400 px au centre
 */
export const SECTION_PADDING = 'px-4 sm:px-8 xl:px-[max(2rem,calc((100%-87.5rem)/2))]';
