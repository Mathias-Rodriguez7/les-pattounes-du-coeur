// Les deux façons de faire un don à l'asso (page /don, pied de page)

/** HelloAsso : un don ponctuel, du montant choisi */
export const HELLOASSO_URL =
	'https://www.helloasso.com/associations/les-pattounes-du-coeur/formulaires/1';

/** Teaming : 1 € par mois, sans engagement */
export const TEAMING_URL = 'https://www.teaming.net/lespattounesducoeur';

/**
 * Don de matériel (page /don#materiel) : ce dont l'association a souvent besoin.
 * Première version, à faire valider par l'association
 */
export const MATERIAL_NEEDS = [
	'Croquettes et pâtée (chatons et adultes)',
	'Litière et bacs à litière',
	'Caisses de transport',
	'Couvertures, plaids et coussins',
	'Griffoirs, arbres à chat et jouets',
	'Gamelles et fontaines à eau'
];

/** Comment le matériel arrive à l'association */
export const MATERIAL_HANDOVER_OPTIONS = [
	{ value: 'depot', label: 'Je peux le déposer' },
	{ value: 'collecte', label: 'Il faut venir le chercher' }
] as const;
