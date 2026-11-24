import type { NewsType } from '@prisma/client';
import { getNewsImage } from '#lib/utils/newsImg.ts';

// =====================================================================
// Les visuels des réseaux sociaux, fabriqués dans le navigateur (canvas), en JPG carré 1080 px :
// - la couverture : l'image du type de news, le logo, et le TITRE de la news écrit dessus ;
// - une News chats : en plus, la photo principale de chaque chat (recadrée selon son point de
//   focus) avec son prénom. Les photos passent par le site (même origine) : voir cat-photo.
// Rien n'est enregistré : c'est refait à chaque ouverture de « Partager ».
// =====================================================================

const SIZE = 1080;
const PINK = '#e06a80';

function loadImage(src: string): Promise<HTMLImageElement> {
	return new Promise((resolve, reject) => {
		const image = new Image();
		image.onload = () => resolve(image);
		image.onerror = () => reject(new Error(`Image introuvable : ${src}`));
		image.src = src;
	});
}

/** Remplit tout le carré, recadré autour du point de focus (en %, 50/50 = le centre) */
function drawCover(
	ctx: CanvasRenderingContext2D,
	image: HTMLImageElement,
	focusX = 50,
	focusY = 50
) {
	const scale = Math.max(SIZE / image.width, SIZE / image.height);
	const width = image.width * scale;
	const height = image.height * scale;
	const x = (SIZE - width) * (focusX / 100);
	const y = (SIZE - height) * (focusY / 100);
	ctx.drawImage(image, x, y, width, height);
}

/** Le dégradé sombre du bas : le texte blanc reste lisible sur n'importe quelle image */
function drawShade(ctx: CanvasRenderingContext2D, from: number) {
	const gradient = ctx.createLinearGradient(0, SIZE * from, 0, SIZE);
	gradient.addColorStop(0, 'rgba(0,0,0,0)');
	gradient.addColorStop(1, 'rgba(0,0,0,0.7)');
	ctx.fillStyle = gradient;
	ctx.fillRect(0, SIZE * from, SIZE, SIZE * (1 - from));
}

/** La police du site (déjà chargée sur la page) */
function fontFamily(): string {
	return getComputedStyle(document.body).fontFamily || 'sans-serif';
}

/** Découpe un texte en lignes qui tiennent dans `maxWidth` */
function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
	const lines: string[] = [];
	let line = '';
	for (const word of text.split(/\s+/)) {
		const next = line ? `${line} ${word}` : word;
		if (ctx.measureText(next).width > maxWidth && line) {
			lines.push(line);
			line = word;
		} else {
			line = next;
		}
	}
	if (line) lines.push(line);
	return lines;
}

/** Le texte en bas, sur 3 lignes au plus : la taille diminue si le titre est long */
function drawBottomText(ctx: CanvasRenderingContext2D, text: string, startSize: number) {
	const margin = 72;
	const maxWidth = SIZE - margin * 2;
	let size = startSize;
	let lines: string[];
	do {
		ctx.font = `700 ${size}px ${fontFamily()}`;
		lines = wrap(ctx, text, maxWidth);
		size -= 4;
	} while (lines.length > 3 && size > 40);
	if (lines.length > 3) lines = [...lines.slice(0, 2), `${lines[2]}…`];

	const lineHeight = size * 1.2;
	ctx.fillStyle = '#ffffff';
	ctx.textBaseline = 'alphabetic';
	lines.forEach((line, index) => {
		ctx.fillText(line, margin, SIZE - margin - (lines.length - 1 - index) * lineHeight);
	});
}

/** Le logo dans une pastille blanche, en haut à gauche */
async function drawLogo(ctx: CanvasRenderingContext2D) {
	const logo = await loadImage('/img/logo.png');
	const radius = 70;
	const cx = 60 + radius;
	const cy = 60 + radius;
	ctx.save();
	ctx.beginPath();
	ctx.arc(cx, cy, radius, 0, Math.PI * 2);
	ctx.fillStyle = '#ffffff';
	ctx.fill();
	ctx.lineWidth = 8;
	ctx.strokeStyle = PINK;
	ctx.stroke();
	ctx.clip();
	const inner = radius * 1.6;
	ctx.drawImage(logo, cx - inner / 2, cy - inner / 2, inner, inner);
	ctx.restore();
}

function newCanvas() {
	const canvas = document.createElement('canvas');
	canvas.width = SIZE;
	canvas.height = SIZE;
	const ctx = canvas.getContext('2d');
	if (!ctx) throw new Error('Canvas indisponible');
	return { canvas, ctx };
}

function toJpeg(canvas: HTMLCanvasElement): Promise<Blob> {
	return new Promise((resolve, reject) =>
		canvas.toBlob(
			(blob) => (blob ? resolve(blob) : reject(new Error('Export impossible'))),
			'image/jpeg',
			0.9
		)
	);
}

/** La couverture : l'image du type, le logo, et le titre de la news */
export async function coverVisual(type: NewsType, title: string): Promise<Blob> {
	await document.fonts?.ready;
	const { canvas, ctx } = newCanvas();
	drawCover(ctx, await loadImage(getNewsImage(type)));
	drawShade(ctx, 0.4);
	await drawLogo(ctx);
	drawBottomText(ctx, title, 76);
	return toJpeg(canvas);
}

/** Une diapositive de News chats : la photo principale du chat et son prénom */
export async function catVisual(cat: {
	id: string;
	name: string | null;
	focusX?: number;
	focusY?: number;
}): Promise<Blob> {
	await document.fonts?.ready;
	const { canvas, ctx } = newCanvas();
	drawCover(ctx, await loadImage(`/dashboard/news/cat-photo/${cat.id}`), cat.focusX, cat.focusY);
	drawShade(ctx, 0.6);
	drawBottomText(ctx, cat.name ?? 'Sans nom', 88);
	return toJpeg(canvas);
}
