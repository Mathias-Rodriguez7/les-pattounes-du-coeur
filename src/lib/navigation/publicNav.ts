// Les pages du site public et LEUR NOM, partagés par le menu (Navbar) et le footer :
// un seul endroit où les nommer (review frontend : « Infos » dans le menu, « Info » dans
// le footer, « Donation » d'un côté, « Faire un don » de l'autre…).
// path : sans « / » au début, comme resolve() l'attend.
export const PUBLIC_PAGES = {
	cats: { path: 'adoptions/chat', label: 'Chats à adopter' },
	adoptionForm: { path: 'adoptions/formChat', label: 'Formulaire d’adoption' },
	donate: { path: 'don', label: 'Faire un don' },
	info: { path: 'association/info', label: 'Infos' },
	news: { path: 'association/news', label: 'News' },
	advice: { path: 'association/conseils', label: 'Conseils' },
	act: { path: 'agir', label: 'Agir' }
} as const;

/** La boutique : un site externe */
export const SHOP = { href: 'https://www.creapourtoi.fr/boutique/', label: 'Boutique' } as const;
