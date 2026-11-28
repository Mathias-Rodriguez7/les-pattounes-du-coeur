// src/lib/constants/orgIcons.ts
import {
	Bookmark,
	Cat,
	ClipboardCheck,
	FileText,
	Send,
	Coins,
	Gavel,
	Gift,
	Handshake,
	Heart,
	HeartHandshake,
	HouseHeart,
	Mail,
	Megaphone,
	Package,
	PawPrint,
	Scissors,
	Share2,
	Siren,
	Stethoscope,
	Syringe,
	UserPlus,
	Users,
	Euro
} from '@lucide/svelte';

/** Les icônes proposées pour un pôle ou une carte de l'organigramme (la clé est en base) */
export const ORG_ICONS = {
	siren: { label: 'Gyrophare', icon: Siren },
	gavel: { label: 'Marteau', icon: Gavel },
	paw: { label: 'Patte', icon: PawPrint },
	cat: { label: 'Chat', icon: Cat },
	home: { label: 'Maison', icon: HouseHeart },
	vet: { label: 'Stéthoscope', icon: Stethoscope },
	care: { label: 'Seringue', icon: Syringe },
	scissors: { label: 'Stérilisation', icon: Scissors },
	megaphone: { label: 'Mégaphone', icon: Megaphone },
	share: { label: 'Partage', icon: Share2 },
	heart: { label: 'Cœur', icon: Heart },
	adopt: { label: 'Adoption', icon: HeartHandshake },
	gift: { label: 'Cadeau', icon: Gift },
	package: { label: 'Colis', icon: Package },
	coins: { label: 'Pièces', icon: Coins },
	euro: { label: 'Euro', icon: Euro },
	handshake: { label: 'Poignée de main', icon: Handshake },
	mail: { label: 'Mail', icon: Mail },
	join: { label: 'Nouvelle personne', icon: UserPlus },
	team: { label: 'Équipe', icon: Users },
	check: { label: 'Fiche cochée', icon: ClipboardCheck },
	send: { label: 'Envoi', icon: Send },
	form: { label: 'Formulaire', icon: FileText },
	bookmark: { label: 'Réservation', icon: Bookmark }
} as const;

export type OrgIconKey = keyof typeof ORG_ICONS;

/** L'icône d'une clé lue en base (rien si vide ou inconnue) */
export const orgIcon = (key: string | null | undefined) =>
	key && key in ORG_ICONS ? ORG_ICONS[key as OrgIconKey].icon : null;
