// src/lib/types/cat.ts
import type { SosView } from '#lib/server/sos/queries.ts';
import { OPEN_FORM_STATUSES } from '#lib/constants/forms.ts';
import type {
	Prisma,
	Outdoor,
	SexCat,
	CatStatus,
	HairLength,
	Vaccinate,
	Sickness,
	Volunteer,
	MediaCat,
	Adoption,
	Care,
	News
} from '@prisma/client';
import type { PlacementFull } from './placement';
import type { HostBasic } from '#lib/types/host.ts';
import { volunteerSecretFields } from '#lib/types/volunteer.ts';
import { formInclude, type BlacklistInfo, type FormWithBlacklist } from '#lib/types/form.ts';

// ✅ La galerie : photo principale d'abord, puis par ordre d'ajout.
// Jamais d'URL stockée : elle est calculée à partir de la storageKey.
export const catGalleryArgs = {
	orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
	include: {
		file: { select: { id: true, type: true, storageKey: true, mimeType: true, originalName: true } }
	}
} satisfies Prisma.Cat$mediaArgs;

// ✅ Types Prisma avec relations
// ✅ UNE seule définition de ce que charge la fiche d'un chat :
// la requête (load) ET le type (CatFull) en découlent, ils ne peuvent plus diverger.
export const catFullArgs = {
	include: {
		media: catGalleryArgs,
		sicknesses: true,
		// Chat libre (ou ancien chat libre) : payeur, relâchage, nourrisseur.
		// La page Chats ne charge que les chats de la bénévole (tous pour l'admin) : le contact
		// du nourrisseur n'est vu que par l'admin et la bénévole du chat
		freeInfo: true,
		// Qui a proposé le chat à l'adoption (le circuit de publication)
		publicationRequestedBy: { select: { profil: { select: { firstName: true, lastName: true } } } },
		// Qui l'a réservé (« Réservé le 20/11 par Margaux »)
		reservedBy: { select: { profil: { select: { firstName: true, lastName: true } } } },
		placements: {
			include: { host: { include: { profil: true } } }
		},
		volunteers: {
			include: { volunteer: { omit: volunteerSecretFields, include: { profil: true } } }
		},
		// Les demandes d'adoption en attente pour CE chat (demandes précises) :
		// la fiche les affiche et permet de les traiter, comme la page Formulaires
		forms: {
			where: { status: { in: OPEN_FORM_STATUSES }, type: 'ADOPTION_SPECIFIC' },
			orderBy: { createdAt: 'desc' },
			include: formInclude
		},
		// Toutes les adoptions (en cours et annulées), la plus récente d'abord
		adoptions: {
			orderBy: { createdAt: 'desc' },
			include: { profil: true }
		},
		documents: {
			orderBy: { date: 'desc' },
			include: {
				// Jamais la storageKey : la page passe par /api/media/<id>
				media: { select: { id: true, originalName: true, sizeBytes: true } },
				adoption: {
					select: {
						id: true,
						status: true,
						profil: { select: { firstName: true, lastName: true } }
					}
				}
			}
		},
		cares: {
			orderBy: { date: 'desc' },
			include: {
				sickness: { select: { id: true, name: true } },
				veterinarian: { select: { id: true, name: true } },
				documents: {
					orderBy: { createdAt: 'asc' },
					include: { media: { select: { id: true, originalName: true, sizeBytes: true } } }
				}
			}
		}
	}
} satisfies Prisma.CatDefaultArgs;

export type CatFull = Omit<Prisma.CatGetPayload<typeof catFullArgs>, 'forms'> & {
	/** Calculé par le load de la page Chats : la bénévole connectée est-elle associée au chat ? */
	isMine?: boolean;
	/** Calculé par le load : peut le modifier (admin, sa bénévole, ou COMMUNICATION qui valide) */
	canManage?: boolean;
	/** Les demandes en attente, avec leur éventuelle blacklist (ajoutée par le load) */
	forms?: FormWithBlacklist[];
	/** Blacklist active de l'adoptant de la dernière adoption (ajoutée par le load) */
	adopterBlacklist?: BlacklistInfo | null;
	/** Le SOS qui l'a fait entrer (carte « Signalement »), contact retiré si besoin (ajouté par le load) */
	sos?: SosView | null;
};

// ✅ Select réutilisable pour la liste (source unique de vérité)
export const catListSelect = {
	id: true,
	catNumber: true,
	name: true,
	sex: true,
	status: true,
	birthDate: true,
	isVisible: true,
	description: true,
	// Réservé : bandeau sur la carte, plus de demande d'adoption
	reservedAt: true,
	media: {
		where: { isPrimary: true },
		take: 1,
		select: { focalPointX: true, focalPointY: true, file: { select: { storageKey: true } } }
	}
} satisfies Prisma.CatSelect;

// Chat en liste (léger, pour les tableaux et cartes)
export type CatListItem = Prisma.CatGetPayload<{
	select: typeof catListSelect;
}>;

// ✅ Type pour l'édition
export type CatEditData = {
	catNumber: string;
	name: string | null;
	sex: SexCat;
	birthDate: Date | null;
	description: string | null;

	// Infos santé
	isSterilize: boolean;
	isAlreadySterilized: boolean;
	vaccinate: Vaccinate | '';
	isFivTest: boolean;
	isDeworming: boolean;

	// Identification
	isIdentify: boolean;
	chipId: string | null;

	// Compatibilités : null = « Non renseigné »
	isOkDog: boolean | null;
	isOkCat: boolean | null;
	isOkChild: boolean | null;
	outdoorNeed: Outdoor | null;

	// Apparence
	hairLength: HairLength | '';
	color: string;
	origin: string;

	// Visibilité
	isVisible: boolean;
	status: CatStatus;

	sicknesses?: Sickness[];
	placements?: PlacementFull[];
	volunteers?: Volunteer[];
	adoptions?: Adoption[];
	cares?: Care[];
	media?: MediaCat[];
	news?: News[];
};

// ✅ Type pour les props du formulaire
export type CatEditFormProps = {
	editData: CatEditData;
	catId?: string;
	hosts?: HostBasic[];
	onSuccess?: () => void;
	onCancel?: () => void;
};

// ✅ Type pour les erreurs
export type CatFormErrors = {
	name?: string;
	sex?: string;
	birthDate?: string;
	description?: string;
};

// ✅ Type pour créer un chat
export type CatCreateInput = Omit<CatEditData, 'id'> & {
	catNumber: string;
	media?: Array<{
		picture: string;
		focalPointX: number;
		focalPointY: number;
	}>;
};

// Chat sur le site public (page Adoptions et sa fiche) : rien d'interne (puce, notes, statut médical détaillé…)
export const catPublicSelect = {
	...catListSelect,
	color: true,
	hairLength: true,
	// Pas la provenance (origin) : texte libre interne (« trouvé rue… », « abandonné par… »),
	// jamais affiché sur le site, donc jamais envoyé au navigateur
	isOkCat: true,
	isOkDog: true,
	isOkChild: true,
	outdoorNeed: true,
	isSterilize: true,
	isAlreadySterilized: true,
	isDeworming: true,
	isFivTest: true,
	isIdentify: true,
	// Toute la galerie (photos et vidéos), la principale d'abord : remplace la photo seule de catListSelect
	media: catGalleryArgs
} satisfies Prisma.CatSelect;

export type CatPublic = Prisma.CatGetPayload<{ select: typeof catPublicSelect }>;

// Un chat dans CatPicker (choix d'un chat pour une demande d'adoption libre)
export const catPickerSelect = {
	id: true,
	name: true,
	catNumber: true,
	sex: true,
	birthDate: true,
	color: true,
	hairLength: true,
	description: true
} satisfies Prisma.CatSelect;

export type CatPickerItem = Prisma.CatGetPayload<{ select: typeof catPickerSelect }>;

// ✅ Type pour mettre à jour un chat
export type CatUpdateInput = Partial<CatEditData>;

/** Un placement tel que chargé dans la fiche d'un chat (avec la FA et son profil) */
export type CatPlacement = CatFull['placements'][number];

/** Une adoption telle que chargée dans la fiche d'un chat (avec le profil de l'adoptant) */
export type CatAdoption = CatFull['adoptions'][number];
