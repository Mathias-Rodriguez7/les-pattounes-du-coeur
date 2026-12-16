// L'adresse d'un chat sur le site public : /adoptions/chat?cat=C2511004.
// Le numéro Pattounes plutôt que l'identifiant technique : un lien lisible, qu'on peut dicter ou
// recopier, et le même numéro que celui des bénévoles. Les anciens liens (?cat=<uuid>) marchent encore.

type CatRef = { id: string; catNumber: string | null };

/** La valeur de ?cat= pour ce chat : son numéro, sinon son identifiant */
export function catParam(cat: CatRef): string {
	return cat.catNumber ?? cat.id;
}

/** Ce chat est-il celui de ?cat= ? (son numéro, sans tenir compte de la casse, ou son identifiant) */
export function isCatParam(cat: CatRef, param: string | null | undefined): boolean {
	if (!param) return false;
	return cat.id === param || cat.catNumber?.toUpperCase() === param.trim().toUpperCase();
}
