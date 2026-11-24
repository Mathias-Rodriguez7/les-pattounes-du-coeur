import type { NewsFull } from '#lib/types/news.ts';

// =====================================================================
// Les textes prêts à coller sur les réseaux, à partir d'une news.
// Facebook : le lien vers la news sur le site est cliquable.
// Instagram : pas de lien cliquable dans une légende → « lien dans la bio », hashtags à la fin.
// La communication peut toujours les modifier avant de copier.
// =====================================================================

export type SocialNetwork = 'facebook' | 'instagram';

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
