// Ce que voit une personne après avoir envoyé un formulaire du site public, et le mail de
// confirmation qu'elle reçoit : les MÊMES textes (l'écran « Et maintenant ? » et le mail disent
// la même chose). Un seul endroit à modifier si le circuit change.

import { SOS_RESPONSE_DELAY } from './contact.ts';

export type ConfirmationKind =
	| 'SOS'
	| 'LOST_CAT'
	| 'HOST'
	| 'VOLUNTEER'
	| 'COLAB'
	| 'ADOPTION_SPECIFIC'
	| 'ADOPTION_FLEXIBLE'
	| 'MATERIAL_DONATION';

export type Confirmation = {
	/** Le titre de l'écran (« Merci, … ») */
	title: string;
	/** L'objet du mail */
	subject: string;
	/** Ce qui se passe ensuite, dans l'ordre */
	steps: string[];
	/** Un conseil en plus (facultatif) */
	tip?: string;
	/** Des liens utiles (facultatifs) */
	links?: { label: string; url: string }[];
};

/** Pet Alert (avis de recherche diffusé largement, payant) et I-CAD (le fichier national, gratuit) */
export const PET_ALERT_URL = 'https://www.petalert.fr/chat-perdu';
export const ICAD_URL = 'https://www.i-cad.fr';

export const CONFIRMATIONS = {
	SOS: {
		title: 'Merci, votre signalement est bien reçu',
		subject: 'Votre signalement est bien reçu',
		steps: [
			'Une bénévole de l’association vérifie votre signalement.',
			`Une bénévole vous recontacte par téléphone ou par email, sous ${SOS_RESPONSE_DELAY}.`
		],
		tip: 'Si le chat est en danger immédiat et que vous le pouvez, mettez-le à l’abri en attendant.'
	},
	LOST_CAT: {
		title: 'Merci, votre message est bien reçu',
		subject: 'Votre chat perdu : votre message est bien reçu',
		steps: [
			'Les bénévoles des Pattounes ouvrent l’œil : si un chat qui lui ressemble nous est signalé, nous vous prévenons.',
			'Déclarez-le aussi perdu sur I-CAD (le fichier national, gratuit) et sur Pet Alert, qui diffuse l’avis de recherche autour de chez vous.'
		],
		tip: 'Prévenez aussi votre vétérinaire, la mairie et vos voisins, et vérifiez que la puce ou le tatouage est bien à votre nom.',
		links: [
			{ label: 'Déclarer sur I-CAD', url: ICAD_URL },
			{ label: 'Publier sur Pet Alert', url: PET_ALERT_URL }
		]
	},
	HOST: {
		title: 'Merci pour votre candidature de famille d’accueil',
		subject: 'Votre candidature de famille d’accueil est bien reçue',
		steps: [
			'Une bénévole étudie votre candidature.',
			'Elle vous recontacte pour faire connaissance et répondre à vos questions.',
			'Si tout est bon, vous recevez par email le contrat de famille d’accueil à signer en ligne.'
		]
	},
	VOLUNTEER: {
		title: 'Merci pour votre candidature de bénévole',
		subject: 'Votre candidature de bénévole est bien reçue',
		steps: [
			'Une admin de l’association étudie votre candidature.',
			'Elle vous recontacte pour en parler.',
			'Si tout est bon, vous recevez par email une invitation pour créer votre compte bénévole.'
		]
	},
	COLAB: {
		title: 'Merci pour votre proposition',
		subject: 'Votre proposition de partenariat est bien reçue',
		steps: [
			'Une admin de l’association lit votre proposition.',
			'Elle vous répond par email ou par téléphone.'
		]
	},
	ADOPTION_SPECIFIC: {
		title: 'Merci pour votre demande d’adoption',
		subject: 'Votre demande d’adoption est bien reçue',
		steps: [
			'La bénévole qui s’occupe du chat étudie votre demande.',
			'Elle vous recontacte pour faire connaissance et organiser une rencontre.'
		],
		tip: 'Plusieurs familles peuvent demander le même chat : nous vous tenons au courant dans tous les cas.'
	},
	ADOPTION_FLEXIBLE: {
		title: 'Merci pour votre demande d’adoption',
		subject: 'Votre demande d’adoption est bien reçue',
		steps: [
			'Une bénévole étudie votre demande.',
			'Elle vous recontacte quand un chat correspond à ce que vous cherchez.'
		]
	},
	MATERIAL_DONATION: {
		title: 'Merci pour votre proposition de don',
		subject: 'Votre proposition de don de matériel est bien reçue',
		steps: [
			'Une bénévole de l’association lit votre proposition.',
			'Elle vous recontacte par email ou par téléphone pour organiser la remise.'
		]
	}
} satisfies Record<ConfirmationKind, Confirmation>;
