// L'adresse d'un chat sur le site public : sa page /adoptions/chat/C2511004 (et le formulaire
// /adoptions/chat/C2511004/demande). Dans la liste, la fenêtre ouverte s'écrit ?cat=C2511004.
// Le numéro Pattounes plutôt que l'identifiant technique : un lien lisible, qu'on peut dicter ou
// recopier, et le même numéro que celui des bénévoles. Les anciens liens (identifiant) marchent encore.

type CatRef = { id: string; catNumber: string | null };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Un identifiant technique (uuid), et non un numéro de chat ? */
export function isUuid(value: string): boolean {
	return UUID.test(value);
}

/** La référence d'un chat dans ses adresses : son numéro, sinon son identifiant */
export function catParam(cat: CatRef): string {
	return cat.catNumber ?? cat.id;
}

/** Ce chat est-il celui de ?cat= ? (son numéro, sans tenir compte de la casse, ou son identifiant) */
export function isCatParam(cat: CatRef, param: string | null | undefined): boolean {
	if (!param) return false;
	return cat.id === param || cat.catNumber?.toUpperCase() === param.trim().toUpperCase();
}

/** La page du chat : /adoptions/chat/C2511004 */
export function catPath(cat: CatRef): string {
	return `/adoptions/chat/${encodeURIComponent(catParam(cat))}`;
}

/** Le formulaire de demande d'adoption de ce chat : /adoptions/chat/C2511004/demande */
export function catRequestPath(cat: CatRef): string {
	return `${catPath(cat)}/demande`;
}
