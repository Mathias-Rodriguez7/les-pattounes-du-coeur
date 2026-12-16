import { catParam } from '#lib/cats/catParam.ts';
import type { NewsFull } from '#lib/types/news.ts';
import { formatAge } from '#lib/utils/age.ts';

// =====================================================================
// Les textes prêts à coller sur les réseaux, à partir d'une news.
// Facebook : le lien vers la news sur le site est cliquable.
// Instagram et TikTok : pas de lien cliquable dans une légende → « lien dans la bio ».
// Hashtags à la fin.
// Sites d'annonces (Pet Alert, Fonds Saint-Bernard, Seconde Chance) : une annonce PAR CHAT,
// sobre (ni émoji ni hashtag), avec le lien vers sa fiche sur le site.
// La communication peut toujours les modifier avant de copier.
// =====================================================================

export type SocialNetwork =
	'facebook' | 'instagram' | 'tiktok' | 'petalert' | 'saintbernard' | 'secondechance';

/** Le champ de la news qui garde la date de partage sur ce réseau */
export type SharedAtField =
	| 'facebookSharedAt'
	| 'instagramSharedAt'
	| 'tiktokSharedAt'
	| 'petAlertSharedAt'
	| 'saintBernardSharedAt'
	| 'secondeChanceSharedAt';

export interface ShareNetwork {
	key: SocialNetwork;
	label: string;
	/** Réseau social (une publication par news) ou site d'annonces (une annonce par chat) */
	group: 'social' | 'listing';
	field: SharedAtField;
	/** La couleur du logo quand la news y a été partagée */
	activeClass: string;
	/** Où publier */
	composer: { label: string; href: string };
	/** Longueur maximale d'une légende */
	maxLength: number;
}

const META_COMPOSER = {
	label: 'Meta Business',
	href: 'https://business.facebook.com/latest/composer'
};

/** Les réseaux, dans l'ordre d'affichage */
export const SHARE_NETWORKS: ShareNetwork[] = [
	{
		key: 'facebook',
		label: 'Facebook',
		group: 'social',
		field: 'facebookSharedAt',
		activeClass: 'text-[#0866FF]',
		composer: META_COMPOSER,
		maxLength: 63206
	},
	{
		key: 'instagram',
		label: 'Instagram',
		group: 'social',
		field: 'instagramSharedAt',
		activeClass: 'text-[#FF0069]',
		composer: META_COMPOSER,
		maxLength: 2200
	},
	{
		key: 'tiktok',
		label: 'TikTok',
		group: 'social',
		// Le logo TikTok est noir : la couleur du texte reste lisible en mode sombre
		activeClass: 'text-foreground',
		field: 'tiktokSharedAt',
		composer: { label: 'TikTok Studio', href: 'https://www.tiktok.com/tiktokstudio/upload' },
		maxLength: 4000
	},
	// Les sites d'annonces : pas de logo intégré (une icône neutre), une annonce par chat
	{
		key: 'petalert',
		label: 'Pet Alert',
		group: 'listing',
		field: 'petAlertSharedAt',
		activeClass: 'text-foreground',
		composer: { label: 'Pet Alert', href: 'https://www.petalertglobal.com/' },
		maxLength: 5000
	},
	{
		key: 'saintbernard',
		label: 'Fonds Saint-Bernard',
		group: 'listing',
		field: 'saintBernardSharedAt',
		activeClass: 'text-foreground',
		composer: { label: 'Fonds Saint-Bernard', href: 'https://www.fonds-saint-bernard.com/' },
		maxLength: 5000
	},
	{
		key: 'secondechance',
		label: 'Seconde Chance',
		group: 'listing',
		field: 'secondeChanceSharedAt',
		activeClass: 'text-foreground',
		composer: { label: 'Seconde Chance', href: 'https://www.secondechance.org/' },
		maxLength: 5000
	}
];

export const isListingSite = (key: SocialNetwork) =>
	SHARE_NETWORKS.find((network) => network.key === key)?.group === 'listing';

export const isSocialNetwork = (value: unknown): value is SocialNetwork =>
	SHARE_NETWORKS.some((network) => network.key === value);

/** Les hashtags de l'asso, à la fin de chaque publication */
export const SHARE_HASHTAGS = [
	'#LesPattounesDuCoeur',
	'#adoption',
	'#chat',
	'#Montpellier',
	'#protectionanimale'
];

/** L'adresse de la news sur le site : la page des news, qui l'ouvre directement */
export function newsUrl(origin: string, newsId: string): string {
	return `${origin.replace(/\/+$/, '')}/association/news?news=${encodeURIComponent(newsId)}`;
}

/** Le début du contenu, sans couper un mot (les réseaux aiment les textes courts) */
function excerpt(content: string | null, max = 280): string {
	const text = (content ?? '').replace(/\s+\n/g, '\n').trim();
	if (text.length <= max) return text;
	const cut = text.slice(0, max);
	return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), max - 20)).trim()}…`;
}

/** Les chats d'une News chats : « Figue, Rubis et Câline » */
function catNames(news: NewsFull): string {
	const names = news.cats.map((cat) => cat.name ?? 'un chat sans nom');
	if (names.length <= 1) return names.join('');
	return `${names.slice(0, -1).join(', ')} et ${names.at(-1)}`;
}

function body(news: NewsFull): string {
	if (news.type === 'NEWSCATS' && news.cats.length > 0) {
		const many = news.cats.length > 1;
		return `${catNames(news)} ${many ? 'cherchent' : 'cherche'} ${many ? 'une famille' : 'sa famille'} ! 🏡\n${excerpt(news.content)}`.trim();
	}
	return excerpt(news.content);
}

/** L'adresse de la fiche d'un chat sur le site (la page Adoptions l'ouvre directement) */
export function catUrl(origin: string, cat: { id: string; catNumber: string | null }): string {
	return `${origin.replace(/\/+$/, '')}/adoptions/chat?cat=${encodeURIComponent(catParam(cat))}`;
}

const SEX_LABEL: Record<string, string> = { MALE: 'Mâle', FEMALE: 'Femelle' };

/** L'annonce d'un chat, pour un site d'annonces : qui il est, sa description, le lien */
export function catListingText(cat: NewsFull['cats'][number], origin: string): string {
	const who = [SEX_LABEL[cat.sex], cat.birthDate ? formatAge(cat.birthDate) : null]
		.filter(Boolean)
		.join(', ');
	const lines = [
		`${cat.name ?? 'Chat sans nom'}${who ? ` · ${who}` : ''}`,
		'',
		(cat.description ?? '').trim(),
		'',
		'Association Les Pattounes du Cœur, Montpellier et alentours.',
		`Sa fiche et la demande d’adoption : ${catUrl(origin, cat)}`
	];
	return lines
		.join('\n')
		.replace(/\n{3,}/g, '\n\n')
		.trim();
}

/** Le texte d'une publication, pour un réseau */
export function shareText(news: NewsFull, network: SocialNetwork, origin: string): string {
	// Site d'annonces, hors News chats : la news, sobre (ni émoji ni hashtag), avec son lien
	if (isListingSite(network)) {
		return [news.title, '', excerpt(news.content), '', `Plus d’infos : ${newsUrl(origin, news.id)}`]
			.join('\n')
			.replace(/\n{3,}/g, '\n\n')
			.trim();
	}
	const lines = [`🐾 ${news.title}`, '', body(news)];
	if (network === 'facebook') {
		lines.push('', `👉 Toutes les infos : ${newsUrl(origin, news.id)}`);
	} else {
		lines.push('', '👉 Toutes les infos : lien dans la bio');
	}
	lines.push('', SHARE_HASHTAGS.join(' '));
	// Pas de lignes vides en double (un contenu vide, par exemple)
	return lines
		.join('\n')
		.replace(/\n{3,}/g, '\n\n')
		.trim();
}
