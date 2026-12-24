// Les informations des pages « Mentions légales » et « Confidentialité ».
// Tout ce qui vaut null s'affiche « [À compléter : …] » sur le site : il suffit de remplir
// ici les réponses de l'association, les deux pages se mettent à jour.
import { CONTACT_EMAIL } from './contact.ts';

export const LEGAL = {
	/** L'éditeur du site : l'association */
	publisher: {
		name: 'Les Pattounes du Cœur',
		form: 'Association loi 1901',
		/** Numéro RNA (W + 9 chiffres), sur le récépissé de déclaration en préfecture */
		rna: 'W343015164' as string | null,
		/** SIRET, seulement si l'association en a un */
		siret: '791 743 958 00021' as string | null,
		/** Adresse du siège social (celle des statuts) */
		address: 'Résidence Le Miradou, escalier F, 287 rue d’Alco, 34080 Montpellier' as string | null,
		email: CONTACT_EMAIL,
		phone: null as string | null
	},
	/** Directeur de la publication : la représentante légale (en général la présidente) */
	publicationDirector: 'Léonie Béguet, présidente' as string | null,

	/** L'hébergeur du site : le fournisseur du serveur où tourne Coolify */
	host: {
		name: 'Hostinger International Ltd' as string | null,
		address: '61 Lordou Vironos Street, 6023 Larnaca, Chypre' as string | null,
		phone: '+370 645 03378' as string | null,
		website: 'https://www.hostinger.fr' as string | null
	},

	/** Où écrire pour exercer ses droits sur ses données (par défaut : l'email de contact) */
	privacyContact: CONTACT_EMAIL,

	/** Date de la dernière mise à jour des deux pages, affichée en bas */
	updatedAt: '23 décembre 2026'
} as const;

/**
 * Chaque traitement, tel qu'annoncé sur la page Confidentialité (le tableau) : pourquoi, la base
 * légale (RGPD art. 6) et la durée de conservation. Les durées suivent server/retention/policy.ts :
 * si l'une change, changer les deux.
 */
export const TREATMENTS = [
	{
		form: 'Demande d’adoption',
		why: 'Étudier la demande, trouver le chat adapté, préparer le contrat',
		basis: 'Mesures avant un contrat, à votre demande',
		duration: '2 ans si elle n’aboutit pas ; adoptants : tant que le chat est suivi, puis 15 ans'
	},
	{
		form: 'Candidature famille d’accueil',
		why: 'Étudier la candidature, vous confier des chats',
		basis: 'Mesures avant un contrat, à votre demande',
		duration: '2 ans si non retenue ; sinon le temps de l’engagement, puis 5 ans'
	},
	{
		form: 'Candidature bénévole',
		why: 'Étudier la candidature, organiser les missions',
		basis: 'Intérêt légitime de l’association',
		duration: '2 ans si non retenue ; sinon le temps de l’engagement, puis 5 ans'
	},
	{
		form: 'Signalement SOS, chat perdu',
		why: 'Intervenir auprès du chat, vous recontacter',
		basis: 'Intérêt légitime (protéger les animaux)',
		duration: '1 an après la clôture'
	},
	{
		form: 'Position GPS (signalement SOS)',
		why: 'Trouver l’adresse du chat',
		basis: 'Votre consentement',
		duration: 'Le temps du signalement'
	},
	{
		form: 'Don de matériel',
		why: 'Organiser la remise du matériel',
		basis: 'Intérêt légitime',
		duration: 'Le temps de l’échange'
	},
	{
		form: 'Demande de partenariat',
		why: 'Répondre à votre proposition',
		basis: 'Intérêt légitime',
		duration: '3 ans après le dernier échange'
	}
] as const;

/**
 * La durée annoncée pour la liste des personnes à qui l'association ne confie plus d'animal.
 * null : « [À compléter] » sur la page, en attendant l'avis d'un juriste (le serveur garde 20 ans).
 */
export const BLACKLIST_RETENTION: string | null = null;
