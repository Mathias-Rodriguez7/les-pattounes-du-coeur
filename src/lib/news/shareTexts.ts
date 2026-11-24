import type { NewsFull } from '#lib/types/news.ts';

// =====================================================================
// Les textes prêts à coller sur les réseaux, à partir d'une news.
// Facebook : le lien vers la news sur le site est cliquable.
// Instagram et TikTok : pas de lien cliquable dans une légende → « lien dans la bio ».
// Hashtags à la fin.
// La communication peut toujours les modifier avant de copier.
// =====================================================================

export type SocialNetwork = 'facebook' | 'instagram' | 'tiktok';

/** Le champ de la news qui garde la date de partage sur ce réseau */
export type SharedAtField = 'facebookSharedAt' | 'instagramSharedAt' | 'tiktokSharedAt';

export interface ShareNetwork {
	key: SocialNetwork;
	label: string;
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
		field: 'facebookSharedAt',
		activeClass: 'text-[#0866FF]',
		composer: META_COMPOSER,
		maxLength: 63206
	},
	{
		key: 'instagram',
		label: 'Instagram',
		field: 'instagramSharedAt',
		activeClass: 'text-[#FF0069]',
		composer: META_COMPOSER,
		maxLength: 2200
	},
	{
		key: 'tiktok',
		label: 'TikTok',
		// Le logo TikTok est noir : la couleur du texte reste lisible en mode sombre
		activeClass: 'text-foreground',
		field: 'tiktokSharedAt',
		composer: { label: 'TikTok Studio', href: 'https://www.tiktok.com/tiktokstudio/upload' },
		maxLength: 4000
	}
];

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

/** Le texte d'une publication, pour un réseau */
export function shareText(news: NewsFull, network: SocialNetwork, origin: string): string {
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
