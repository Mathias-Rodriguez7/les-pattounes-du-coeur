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
	updatedAt: '11 décembre 2026'
} as const;

/** Les durées de conservation, décidées par l'association (blacklist : en attente de l'avis d'un juriste) */
export const RETENTION = [
	{
		data: 'Demandes d’adoption, candidatures famille d’accueil et bénévole non retenues',
		duration: '2 ans après le dernier échange'
	},
	{
		data: 'Adoptants',
		duration: 'Tant que le chat adopté est suivi par l’association, puis 15 ans'
	},
	{
		data: 'Familles d’accueil et bénévoles',
		duration: 'Le temps de leur engagement, puis 5 ans'
	},
	{ data: 'Signalements SOS et chats perdus', duration: '1 an après la clôture du signalement' },
	{ data: 'Demandes de partenariat', duration: '3 ans après le dernier échange' },
	{
		data: 'Liste des personnes à qui l’association ne confie plus d’animal',
		duration: '20 ans après l’inscription, prolongés en cas de nouvel incident'
	},
	{ data: 'Cookie de connexion (bénévoles)', duration: '24 heures' }
] as const;
