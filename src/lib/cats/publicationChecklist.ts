import { BABY_MAX_AGE_DAYS, PROPOSABLE_STATUSES } from '#lib/constants/cat.ts';

/**
 * Avant de « Proposer à l'adoption » (test UX, règles de l'association) : le chat a 2 mois ou
 * plus, il est identifié et vermifugé, sa description est remplie, il a au moins une photo et un
 * certificat vétérinaire. Tant qu'il manque quelque chose, le bouton reste grisé (et le serveur
 * refuse la demande).
 */

const DAY = 24 * 60 * 60 * 1000;

export type ChecklistKey =
	'age' | 'identified' | 'dewormed' | 'description' | 'photo' | 'vetCertificate';

export interface ChecklistItem {
	key: ChecklistKey;
	label: string;
	ok: boolean;
	/** Où le compléter sur la fiche (l'ancre d'une rubrique), ou « photo » (la galerie) */
	fix: 'cat-profil' | 'cat-soins' | 'cat-documents' | 'photo';
	/** Ce qui manque, en clair */
	missing: string;
}

export interface ChecklistCat {
	birthDate: Date | string | null;
	isIdentify: boolean | null;
	isDeworming: boolean | null;
	description: string | null;
	media: { file: { type: string } }[];
	documents: { kind: string }[];
}

export function publicationChecklist(cat: ChecklistCat, now = new Date()): ChecklistItem[] {
	const ageDays = cat.birthDate ? (now.getTime() - new Date(cat.birthDate).getTime()) / DAY : null;
	return [
		{
			key: 'age',
			label: '2 mois ou plus',
			ok: ageDays !== null && ageDays >= BABY_MAX_AGE_DAYS,
			fix: 'cat-profil',
			missing: ageDays === null ? 'Date de naissance à renseigner' : 'Trop jeune'
		},
		{
			key: 'identified',
			label: 'Identifié',
			ok: cat.isIdentify === true,
			fix: 'cat-soins',
			missing: 'Pas encore'
		},
		{
			key: 'dewormed',
			label: 'Vermifugé',
			ok: cat.isDeworming === true,
			fix: 'cat-soins',
			missing: 'Pas encore'
		},
		{
			key: 'description',
			label: 'Une description',
			ok: !!cat.description?.trim(),
			fix: 'cat-profil',
			missing: 'Vide'
		},
		{
			key: 'photo',
			label: 'Au moins une photo',
			ok: cat.media.some((media) => media.file.type === 'IMAGE'),
			fix: 'photo',
			missing: 'Aucune'
		},
		{
			key: 'vetCertificate',
			label: 'Certificat vétérinaire',
			ok: cat.documents.some((doc) => doc.kind === 'VET_CERTIFICATE'),
			fix: 'cat-documents',
			missing: 'Pas encore dans Documents'
		}
	];
}

/** Ce qui manque encore (vide : le chat peut être proposé) */
export function missingForPublication(cat: ChecklistCat, now = new Date()): ChecklistItem[] {
	return publicationChecklist(cat, now).filter((item) => !item.ok);
}

/**
 * La partie « Pour le proposer à l'adoption » de la fiche s'affiche-t-elle ? Le chat est pris en
 * charge par l'asso (ni bébé, ni FALD), pas encore sur le site, et quelqu'un peut agir : le
 * proposer (sa bénévole, l'admin) ou, une fois proposé, le publier (admin, communication).
 */
export function publicationShown(
	cat: { status: string; isVisible: boolean; publicationRequestedAt: Date | string | null },
	canManage: boolean,
	mayPublish: boolean
): boolean {
	const inCare = (PROPOSABLE_STATUSES as readonly string[]).includes(cat.status);
	if (!inCare || cat.isVisible) return false;
	return cat.publicationRequestedAt ? canManage || mayPublish : canManage;
}
