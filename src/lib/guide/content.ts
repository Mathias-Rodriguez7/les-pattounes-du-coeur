import type { Path } from '$app/types';
import type { VolunteerRole } from '@prisma/client';
import type { GuideIconName } from '#lib/components/guide/guideIcons.ts';

// Le guide d'utilisation du site (test UX, bloc Dashboard) : comment faire chaque chose dans
// l'outil. Le Manuel de la gestionnaire, lui, explique le métier (s'occuper d'un chat).
// Un thème = une page du guide ; ses sections = le sommaire à gauche ; ses étapes = le pas à pas.
// À relire par l'association : c'est elle qui sait comment les choses se passent sur le terrain.

// Le nom d'une icône : le contenu passe du serveur à la page, le composant est retrouvé côté page
export type { GuideIconName };

export interface GuideLink {
	label: string;
	href: Path;
}

export interface GuideStep {
	icon: GuideIconName;
	title: string;
	text: string;
	link?: GuideLink;
}

export interface GuideSection {
	/** L'ancre dans l'adresse (#prendre-un-sos) */
	id: string;
	title: string;
	steps: GuideStep[];
	/** Un conseil, dans un encadré à la fin de la section */
	tip?: string;
}

export interface GuideTheme {
	/** L'adresse : /dashboard/guide/<id> */
	id: string;
	title: string;
	icon: GuideIconName;
	summary: string;
	/** Qui voit ce thème (les admins voient tout) */
	roles: VolunteerRole[];
	sections: GuideSection[];
}

const ALL: VolunteerRole[] = ['ADMIN', 'CO_ADMIN', 'MANAGER', 'COMMUNICATION'];
const ADMINS: VolunteerRole[] = ['ADMIN', 'CO_ADMIN'];

export const GUIDE: GuideTheme[] = [
	{
		id: 'premiers-pas',
		title: 'Premiers pas',
		icon: 'rocket',
		summary: 'Le dashboard, vos tâches, la barre du bas, votre profil.',
		roles: ALL,
		sections: [
			{
				id: 'dashboard',
				title: 'Le dashboard et vos tâches',
				steps: [
					{
						icon: 'zap',
						title: 'Les actions rapides',
						text: 'En haut du dashboard : créer un chat ou ouvrir les SOS en un clic.',
						link: { label: 'Ouvrir le dashboard', href: 'dashboard' }
					},
					{
						icon: 'list-checks',
						title: 'Mes tâches',
						text: 'Tout ce que vous avez à faire, rangé par thème (SOS, chats, adoptions…). Le chiffre rouge : à faire maintenant ; orange : cette semaine. « Rien à signaler » : tout est à jour.'
					},
					{
						icon: 'mouse-pointer-click',
						title: 'Ouvrir une tâche',
						text: 'Touchez une ligne pour voir le détail, puis l’élément : la bonne fiche s’ouvre directement (le chat, le SOS, la demande).'
					}
				]
			},
			{
				id: 'mettre-de-cote',
				title: 'Mettre une tâche de côté',
				steps: [
					{
						icon: 'clock',
						title: 'L’horloge à droite d’une tâche',
						text: 'Vous attendez une réponse, un rendez-vous véto est pris ? Mettez la tâche de côté : demain, dans 1 semaine ou dans 3 semaines.'
					},
					{
						icon: 'rotate-ccw',
						title: 'Elle revient toute seule',
						text: 'À la date choisie, la tâche réapparaît dans vos tâches. Les tâches mises de côté restent visibles en bas, pour les reprendre plus tôt.'
					}
				]
			},
			{
				id: 'se-reperer',
				title: 'Se repérer',
				steps: [
					{
						icon: 'smartphone',
						title: 'Sur téléphone : la barre du bas',
						text: 'Accueil (le dashboard), Chats, le bouton + pour créer, SOS, et Plus pour toutes les autres pages : Formulaires, Documents, Organigramme, Vétérinaires, ce guide…'
					},
					{
						icon: 'monitor',
						title: 'Sur ordinateur : le menu à gauche',
						text: 'Les mêmes pages. La petite flèche en haut le replie pour gagner de la place.'
					}
				]
			},
			{
				id: 'profil',
				title: 'Votre profil',
				steps: [
					{
						icon: 'user',
						title: 'Vos coordonnées',
						text: 'Touchez votre pastille (vos initiales, en haut) puis « Mon profil » : téléphone, adresse, quartier. Ils servent aux admins pour vous confier des SOS près de chez vous.',
						link: { label: 'Ouvrir mon profil', href: 'dashboard/profil' }
					},
					{
						icon: 'key',
						title: 'Email et mot de passe',
						text: 'Sur la même page, plus bas : changer d’email ou de mot de passe.'
					}
				]
			}
		]
	},
	{
		id: 'sos',
		title: 'Les SOS',
		icon: 'siren',
		summary: 'Du signalement à la clôture : prendre en charge, aller sur place, créer le chat.',
		roles: ALL,
		sections: [
			{
				id: 'arrivee',
				title: 'Où arrivent les SOS',
				steps: [
					{
						icon: 'inbox',
						title: 'Un signalement arrive',
						text: 'Quelqu’un remplit le formulaire « Signaler un chat » du site, ou une admin saisit un appel ou un mail.'
					},
					{
						icon: 'shield-check',
						title: '« À valider », puis « À prendre »',
						text: 'Une admin vérifie d’abord le signalement. Validé, il passe « À prendre » : toutes les bénévoles le voient dans la page SOS.',
						link: { label: 'Ouvrir les SOS', href: 'dashboard/sos' }
					}
				]
			},
			{
				id: 'prendre-en-charge',
				title: 'Prendre un SOS en charge',
				steps: [
					{
						icon: 'search',
						title: 'Choisir un SOS',
						text: 'Dans la page SOS, ouvrez un SOS « À prendre ». Le lieu, la personne qui signale et la description sont sur sa fiche.'
					},
					{
						icon: 'hand',
						title: 'Cliquer « Je le prends en charge »',
						text: 'Le SOS passe « En cours », à votre nom, et disparaît de la liste des autres bénévoles. En haut de sa fiche, une frise montre les étapes, et « Maintenant » le bouton de l’étape suivante.'
					},
					{
						icon: 'phone',
						title: 'Appeler la personne qui signale',
						text: 'Son numéro est dans le bloc « La personne qui signale ». Notez ce qu’elle vous dit dans le SOS.'
					}
				]
			},
			{
				id: 'sur-place',
				title: 'Sur place',
				steps: [
					{
						icon: 'map-pin',
						title: 'Trouver le lieu',
						text: 'Dans le bloc « Le lieu », « Ouvrir la position GPS dans Maps » lance l’itinéraire sur votre téléphone.'
					},
					{
						icon: 'tag',
						title: 'Choisir la catégorie',
						text: '« Modifier le SOS » : chat donné, chat trouvé, chat soigné ou chat stérilisé. Elle sert aux statistiques de l’association.'
					}
				],
				tip: 'Que faire avec le chat une fois sur place ? Le Manuel de la gestionnaire l’explique, selon son état.'
			},
			{
				id: 'creer-le-chat',
				title: 'Créer ou rattacher le chat',
				steps: [
					{
						icon: 'plus',
						title: 'Créer le chat depuis le SOS',
						text: 'Dans le bloc « Chats pris en charge », « Créer un chat » ouvre une fiche déjà liée au SOS. Un SOS peut avoir plusieurs chats.'
					},
					{
						icon: 'link',
						title: 'Un chat déjà créé',
						text: 'Ouvrez sa fiche : carte « Signalement », choisissez le SOS, puis « Rattacher ».'
					},
					{
						icon: 'circle-check',
						title: 'Clôturer le SOS',
						text: 'Quand tous les chats du SOS sont pris en charge par l’association : « Clôturer le SOS », dans l’étape « Maintenant ». Un chat oublié ? « Rouvrir le SOS ».'
					}
				]
			},
			{
				id: 'sans-suite',
				title: 'Classer sans suite',
				steps: [
					{
						icon: 'archive',
						title: 'Quand il n’y a rien à faire',
						text: 'Plus de nouvelles de la personne, chat pas revu, géré par une autre association, propriétaire retrouvé… Sous les étapes du SOS : « Classer sans suite… », avec le motif. Possible tant qu’aucun chat n’y est lié.'
					},
					{
						icon: 'rotate-ccw',
						title: 'Le rouvrir si besoin',
						text: 'Un SOS classé sans suite ou clôturé se reprend avec « Rouvrir le SOS ».'
					}
				]
			}
		]
	},
	{
		id: 'chats',
		title: 'Les chats',
		icon: 'cat',
		summary: 'Créer et compléter une fiche, les soins, les statuts, proposer à l’adoption.',
		roles: ALL,
		sections: [
			{
				id: 'creer',
				title: 'Créer une fiche',
				steps: [
					{
						icon: 'plus',
						title: 'Le bouton + ou « Créer un chat »',
						text: 'Le + de la barre du bas (ou « Chat » dans les actions rapides), ou « Créer un chat » depuis un SOS.',
						link: { label: 'Ouvrir mes chats', href: 'dashboard/chat' }
					},
					{
						icon: 'cat',
						title: 'Chat de l’asso ou chat libre',
						text: 'Un chat de l’asso est suivi jusqu’à son adoption (numéro C…). Un chat libre est soigné ou stérilisé puis relâché (numéro L…).'
					}
				]
			},
			{
				id: 'completer',
				title: 'Compléter la fiche',
				steps: [
					{
						icon: 'panels',
						title: 'Les onglets',
						text: 'Suivi (bénévole, famille d’accueil, notes), Profil, Maladies, Documents, Soins et Historique des placements.'
					},
					{
						icon: 'camera',
						title: 'Photos, profil, compatibilités',
						text: 'L’appareil photo sur la photo ajoute des images. Le crayon (« Modifier le chat ») change le profil, les compatibilités (chiens, chats, enfants, extérieur) et la description.'
					},
					{
						icon: 'list-checks',
						title: 'Ce qui manque est dans vos tâches',
						text: 'Une fiche incomplète, un vaccin à prévoir ou une stérilisation à faire apparaissent dans vos tâches, au bon moment.'
					}
				]
			},
			{
				id: 'soins',
				title: 'Les soins',
				steps: [
					{
						icon: 'syringe',
						title: 'Ajouter un soin',
						text: 'Onglet Soins › « Ajouter » : vaccination, déparasitage, stérilisation, identification, test FIV/FeLV, bilan senior, traitement…'
					},
					{
						icon: 'bell',
						title: 'Les rappels',
						text: 'Le vaccin suivant et le bilan senior (dès 10 ans, puis chaque année) reviennent dans vos tâches à la bonne date.'
					}
				]
			},
			{
				id: 'statuts',
				title: 'Les statuts',
				steps: [
					{
						icon: 'baby',
						title: 'Bébé',
						text: 'Moins de 2 mois : mis tout seul à la création. À 2 mois, une tâche vous demande de choisir la suite (En socia, Disponible…).'
					},
					{
						icon: 'heart-pulse',
						title: 'En socia, En soins, FALD',
						text: 'En socialisation ; en soins ; FALD = en famille d’accueil longue durée. Ces chats ne sont pas sur le site.'
					},
					{
						icon: 'eye',
						title: 'Disponible',
						text: 'Le seul statut visible sur le site, une fois la publication validée. Puis Adopté (ou Libre, Décédé).'
					}
				]
			},
			{
				id: 'proposer',
				title: 'Proposer à l’adoption',
				steps: [
					{
						icon: 'send',
						title: 'La fiche est prête',
						text: 'Photos, description, compatibilités : dans le bandeau « Pas encore sur le site », cliquez « Proposer à l’adoption ».'
					},
					{
						icon: 'badge-check',
						title: 'La communication valide',
						text: 'L’équipe communication vérifie et publie. S’il manque quelque chose, elle vous le dit sur la fiche : complétez, puis « Reproposer ».'
					}
				]
			}
		]
	},
	{
		id: 'adoptions',
		title: 'Les adoptions',
		icon: 'heart',
		summary: 'Traiter une demande, réserver, contrat et certificat, finaliser (I-CAD).',
		roles: ALL,
		sections: [
			{
				id: 'demandes',
				title: 'Les deux types de demande',
				steps: [
					{
						icon: 'clipboard-list',
						title: 'Pour un chat précis, ou sans chat précis',
						text: 'Dans Formulaires, « Pour Pistache » = la personne veut ce chat-là ; « Sans chat précis » = elle décrit ce qu’elle cherche et vous l’aidez à trouver.',
						link: { label: 'Ouvrir les formulaires', href: 'dashboard/forms' }
					}
				]
			},
			{
				id: 'suivre',
				title: 'Suivre une demande',
				steps: [
					{
						icon: 'play',
						title: '« Je m’en occupe »',
						text: 'Ouvrez la demande et cliquez « Je m’en occupe » : elle passe « En cours », et les autres voient que vous la traitez.'
					},
					{
						icon: 'phone',
						title: 'Appeler la personne',
						text: 'Ses réponses sont dans les onglets (Personne, Foyer, Le chat…). Notez vos échanges dans l’onglet Notes.'
					},
					{
						icon: 'mail',
						title: 'Si ce n’est pas possible',
						text: '« Refuser » : un message part par email à la personne, signé de votre nom. La raison, elle, reste dans les notes de la demande.'
					}
				]
			},
			{
				id: 'reserver',
				title: 'Réserver un chat',
				steps: [
					{
						icon: 'bookmark',
						title: 'Une famille est en cours',
						text: '« Réserver » en haut de la fiche du chat : sur le site, il apparaît réservé et personne d’autre ne peut faire de demande. « Retirer la réservation » si ça ne se fait pas.'
					}
				]
			},
			{
				id: 'creer-adoption',
				title: 'Créer l’adoption',
				steps: [
					{
						icon: 'heart-handshake',
						title: '« Créer l’adoption »',
						text: 'Depuis la demande (ou « Adopter » sur la fiche du chat). Choisissez la période d’essai (1 à 6 mois).'
					},
					{
						icon: 'file-text',
						title: 'Le contrat et le certificat',
						text: 'Joignez le contrat d’adoption et le certificat d’engagement signés, en PDF. Les modèles sont dans Documents.',
						link: { label: 'Ouvrir les documents', href: 'dashboard/information' }
					}
				]
			},
			{
				id: 'finaliser',
				title: 'Finaliser l’adoption',
				steps: [
					{
						icon: 'badge-check',
						title: 'À la fin de la période d’essai',
						text: '« Finaliser » sur la fiche du chat : l’adoption devient définitive. L’association transfère alors l’identification (I-CAD) au nom de l’adoptant.'
					},
					{
						icon: 'undo',
						title: 'Si ça se passe mal',
						text: '« Annuler l’adoption » : le chat revient à l’association, il faudra lui trouver une famille d’accueil.'
					}
				]
			}
		]
	},
	{
		id: 'placements',
		title: 'FA et placements',
		icon: 'house',
		summary: 'Comment un chat est placé, la pause, le relais, le retour.',
		roles: ALL,
		sections: [
			{
				id: 'comment',
				title: 'Comment un chat est placé',
				steps: [
					{
						icon: 'house',
						title: 'Une admin propose le chat',
						text: 'C’est une admin qui propose le chat à une famille d’accueil. Si votre chat n’a pas de FA, la fiche vous le dit.'
					},
					{
						icon: 'truck',
						title: 'Proposé, En transfert, En place',
						text: 'La FA accepte (ou refuse). Le chat est « En transfert » jusqu’à son arrivée, puis « En place ».'
					}
				]
			},
			{
				id: 'suivre-placement',
				title: 'Suivre le placement de votre chat',
				steps: [
					{
						icon: 'home',
						title: 'La carte Famille d’accueil',
						text: 'Sur la fiche du chat (onglet Suivi) : la FA, depuis quand, et « Appeler » ou « Écrire » pour la joindre.'
					}
				]
			},
			{
				id: 'pause-relais',
				title: 'La pause et le relais',
				steps: [
					{
						icon: 'pause',
						title: 'La FA s’absente',
						text: 'Le placement est mis en pause avec une date de retour. Une autre FA peut prendre le relais pendant ce temps.'
					},
					{
						icon: 'rotate-ccw',
						title: 'Le retour',
						text: 'À la date prévue, une tâche le rappelle : le chat revient (« Reprendre ») ou reste chez la FA relais (« Terminer »).'
					}
				]
			}
		]
	},
	{
		id: 'news',
		title: 'News et réseaux',
		icon: 'newspaper',
		summary: 'Écrire une actu, les publications à valider, mettre un chat en avant.',
		roles: ['ADMIN', 'CO_ADMIN', 'COMMUNICATION'],
		sections: [
			{
				id: 'ecrire',
				title: 'Écrire une publication',
				steps: [
					{
						icon: 'newspaper',
						title: 'Page News › Ajouter',
						text: 'Actu, newsletter, histoire, nouveaux chats ou évènement.',
						link: { label: 'Ouvrir les news', href: 'dashboard/news' }
					},
					{
						icon: 'share',
						title: 'Les réseaux',
						text: 'Indiquez où elle a été partagée (Facebook, Instagram, TikTok…) pour garder le suivi.'
					}
				]
			},
			{
				id: 'valider',
				title: 'Les publications à valider',
				steps: [
					{
						icon: 'send',
						title: 'Une bénévole propose un chat',
						text: 'Il arrive dans vos tâches, « Publications à valider ». Ouvrez la fiche, vérifiez les photos et la description.'
					},
					{
						icon: 'badge-check',
						title: '« Publier » ou « Refuser »',
						text: 'Publier met le chat sur le site. Refuser : écrivez ce qui manque, la bénévole le verra sur la fiche.'
					}
				]
			},
			{
				id: 'mettre-en-avant',
				title: 'Mettre un chat en avant',
				steps: [
					{
						icon: 'megaphone',
						title: 'Un chat qui attend',
						text: 'Un chat visible depuis longtemps sans aucune demande arrive dans « À mettre en avant » : un post, une story, une news.'
					}
				]
			}
		]
	},
	{
		id: 'administration',
		title: 'Administration',
		icon: 'shield',
		summary: 'Valider les SOS, placer les chats, candidatures, rôles, avis, blacklist.',
		roles: ADMINS,
		sections: [
			{
				id: 'valider-sos',
				title: 'Valider ou refuser un SOS',
				steps: [
					{
						icon: 'shield-check',
						title: 'Les SOS « À valider »',
						text: '« Valider · envoyer aux bénévoles », « Refuser… » (avec un motif) ou « C’est le même SOS… » pour un doublon.',
						link: { label: 'Ouvrir les SOS', href: 'dashboard/sos' }
					},
					{
						icon: 'user-pen',
						title: 'Confier un SOS',
						text: 'Sur un SOS, « Confier à… » le donne directement à une bénévole.'
					}
				]
			},
			{
				id: 'placer',
				title: 'Placer un chat',
				steps: [
					{
						icon: 'house',
						title: 'Proposer à une FA',
						text: 'Fiche du chat › carte Famille d’accueil › « Ajouter ». Puis notez la réponse de la FA (elle accepte ou refuse).'
					},
					{
						icon: 'truck',
						title: 'L’arrivée',
						text: '« Arrivé » quand le chat est chez elle. Ensuite : pause, « Proposer un relais », « Reprendre », « Terminer ».'
					}
				]
			},
			{
				id: 'candidatures',
				title: 'Candidatures et invitations',
				steps: [
					{
						icon: 'mail',
						title: 'Créer la FA ou la bénévole',
						text: 'Formulaires › la candidature › « Créer la FA » ou « Créer le bénévole » : une invitation part par email. La candidature affiche ensuite qui l’a envoyée, et quand.',
						link: { label: 'Ouvrir les formulaires', href: 'dashboard/forms' }
					},
					{
						icon: 'hourglass',
						title: 'Invitations en attente',
						text: 'Pages Bénévoles et FA : les invitations envoyées, pas encore acceptées. Les candidatures à étudier, elles, sont dans Formulaires. Lien expiré : « Renvoyer ».'
					}
				]
			},
			{
				id: 'roles',
				title: 'Les rôles',
				steps: [
					{
						icon: 'users',
						title: 'Bénévole, communication, co-admin, admin',
						text: 'La co-admin a tous les pouvoirs d’une admin, sauf changer les rôles, toucher aux comptes admin et modifier le bureau.',
						link: { label: 'Ouvrir les bénévoles', href: 'dashboard/benevole' }
					}
				]
			},
			{
				id: 'avis-blacklist',
				title: 'Avis, blacklist, organigramme',
				steps: [
					{
						icon: 'bell',
						title: 'La cloche du dashboard',
						text: 'Le départ d’une bénévole (ce qui a été rendu) et les demandes d’arrêt des FA. « J’ai vu » les retire pour vous.'
					},
					{
						icon: 'ban',
						title: 'La blacklist',
						text: 'Une personne blacklistée est signalée sur ses demandes.',
						link: { label: 'Ouvrir la blacklist', href: 'dashboard/blacklist' }
					},
					{
						icon: 'network',
						title: 'L’organigramme',
						text: 'Le bureau, les pôles et qui fait quoi.',
						link: { label: 'Ouvrir l’organigramme', href: 'dashboard/organigramme' }
					}
				]
			}
		]
	},
	{
		id: 'aide',
		title: 'Documents et aide',
		icon: 'book',
		summary: 'Contrats, Manuel de la gestionnaire, qui contacter.',
		roles: ALL,
		sections: [
			{
				id: 'documents',
				title: 'Les documents',
				steps: [
					{
						icon: 'file-text',
						title: 'Contrats et modèles',
						text: 'Contrat d’adoption, certificat d’engagement, contrat de cession, hébergement, guides et fiches santé.',
						link: { label: 'Ouvrir les documents', href: 'dashboard/information' }
					}
				]
			},
			{
				id: 'manuel',
				title: 'Le Manuel de la gestionnaire',
				steps: [
					{
						icon: 'book',
						title: 'Le métier',
						text: 'Le Manuel explique comment s’occuper d’un chat et d’un SOS sur le terrain. Ce guide, lui, explique le site.'
					}
				]
			},
			{
				id: 'contacter',
				title: 'Qui contacter',
				steps: [
					{
						icon: 'network',
						title: 'L’organigramme',
						text: 'Qui fait quoi dans l’association : à qui demander quand on bloque.',
						link: { label: 'Ouvrir l’organigramme', href: 'dashboard/organigramme' }
					},
					{
						icon: 'stethoscope',
						title: 'Les vétérinaires',
						text: 'Les cliniques partenaires de l’association.',
						link: { label: 'Ouvrir les vétérinaires', href: 'dashboard/veterinaires' }
					}
				]
			}
		]
	}
];

/** Les thèmes qu'une personne voit, selon son rôle */
export function guideFor(role: VolunteerRole): GuideTheme[] {
	return GUIDE.filter((theme) => theme.roles.includes(role));
}
