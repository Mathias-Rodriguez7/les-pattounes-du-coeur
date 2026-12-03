// Réduction des photos DANS LE NAVIGATEUR, avant l'envoi.
// Une photo de téléphone fait 3 à 12 Mpx et 2 à 6 Mo ; elle s'affiche au plus sur ~800 px.
// On la ramène à 1600 px de côté maximum, en WebP : ~150 Ko, sans perte visible à l'écran.
// Bonus : le dessin sur un canvas ne recopie pas les métadonnées EXIF (dont la position GPS
// où la photo a été prise, souvent le domicile d'une famille d'accueil).
import type { UploadPurpose } from './rules';

/** Les envois qui sont des photos à afficher. Les documents (certificats, factures…) restent intacts. */
export const PHOTO_PURPOSES: ReadonlySet<UploadPurpose> = new Set(['catGallery', 'news']);

/** Le plus grand côté d'une photo envoyée (assez pour un affichage plein écran net) */
export const PHOTO_MAX_SIDE = 1600;
/** Qualité de compression : 0,82 ne se distingue pas de l'original à l'écran */
export const PHOTO_QUALITY = 0.82;

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/** 4032×3024 dans 1600 → 1600×1200 ; une image déjà petite garde sa taille (jamais agrandie) */
export function fitWithin(width: number, height: number, maxSide: number) {
	const scale = Math.min(1, maxSide / Math.max(width, height));
	return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/** "IMG_1234.HEIC.jpg" + "image/webp" → "IMG_1234.HEIC.webp" (seule la dernière extension change) */
export function renameForType(name: string, mimeType: string): string {
	const extension = mimeType === 'image/webp' ? 'webp' : 'jpg';
	const dot = name.lastIndexOf('.');
	return `${dot > 0 ? name.slice(0, dot) : name}.${extension}`;
}

function encode(
	bitmap: ImageBitmap,
	width: number,
	height: number,
	type: 'image/webp' | 'image/jpeg'
): Promise<Blob | null> {
	const canvas = document.createElement('canvas');
	canvas.width = width;
	canvas.height = height;
	const context = canvas.getContext('2d');
	if (!context) return Promise.resolve(null);
	// Le JPEG n'a pas de transparence : un fond blanc plutôt que noir sous un PNG transparent
	if (type === 'image/jpeg') {
		context.fillStyle = '#fff';
		context.fillRect(0, 0, width, height);
	}
	context.imageSmoothingQuality = 'high';
	context.drawImage(bitmap, 0, 0, width, height);
	return new Promise((resolve) => canvas.toBlob(resolve, type, PHOTO_QUALITY));
}

/**
 * Renvoie une version réduite de la photo, ou la photo d'origine si la réduction est impossible
 * (navigateur trop ancien, image illisible) ou ne fait rien gagner. Ne lève jamais d'erreur :
 * au pire, la photo part telle quelle, comme avant.
 */
export async function compressPhoto(file: File): Promise<File> {
	if (!IMAGE_TYPES.includes(file.type)) return file;

	let bitmap: ImageBitmap;
	try {
		// from-image : une photo prise téléphone tourné reste dans le bon sens
		bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
	} catch {
		return file;
	}

	try {
		const { width, height } = fitWithin(bitmap.width, bitmap.height, PHOTO_MAX_SIDE);
		// Les anciens Safari ne savent pas produire de WebP : ils renvoient du PNG → on passe en JPEG
		let blob = await encode(bitmap, width, height, 'image/webp');
		if (blob && blob.type !== 'image/webp')
			blob = await encode(bitmap, width, height, 'image/jpeg');

		if (!blob || blob.size >= file.size) return file;
		return new File([blob], renameForType(file.name, blob.type), {
			type: blob.type,
			lastModified: file.lastModified
		});
	} catch {
		return file;
	} finally {
		bitmap.close();
	}
}
