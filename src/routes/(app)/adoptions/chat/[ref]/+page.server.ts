import { error, redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { catPublicSelect } from '#lib/types/cat.ts';
import { catParam, catPath, catRequestPath, isUuid } from '#lib/cats/catParam.ts';
import { findCatByRef } from '#lib/server/cats/publicCat.ts';
import { publicMediaUrl } from '#lib/media/urls.ts';

// La page d'un chat à l'adoption : /adoptions/chat/C2511004. Rendue par le serveur, c'est elle que
// lisent Google et les aperçus de partage (Facebook, WhatsApp…)
export const load: PageServerLoad = async ({ params }) => {
	const cat = await findCatByRef(params.ref, catPublicSelect);
	if (!cat) error(404, 'Ce chat n’existe pas');

	// Une adresse qui n'est pas la bonne : redirection définitive (301)
	if (params.ref !== catParam(cat)) {
		// /adoptions/chat/<identifiant> était l'ancienne adresse du FORMULAIRE : on y renvoie
		redirect(301, isUuid(params.ref) ? catRequestPath(cat) : catPath(cat));
	}

	if (cat.isVisible && cat.status === 'AVAILABLE') return { cat };

	// Plus à l'adoption : 410 (« parti pour de bon »), Google retire la page de ses résultats.
	// Adopté et encore public : sa photo et « a trouvé une famille », la réussite de l'asso
	const adopted = cat.isVisible && cat.status === 'ADOPTED';
	const photo = cat.media.find((media) => media.file.type === 'IMAGE');
	error(410, {
		message: 'Ce chat n’est plus à l’adoption',
		goneCat: {
			name: cat.name,
			adopted,
			photo: adopted && photo ? publicMediaUrl(photo.file.storageKey) : null
		}
	});
};
