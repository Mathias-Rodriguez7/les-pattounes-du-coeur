import adapter from '@sveltejs/adapter-node';
import tailwindcss from '@tailwindcss/vite';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [
		tailwindcss(),
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			adapter: adapter(),
			// Les petits fichiers CSS (< 5 Ko : ceux du graphique, des tooltips…) sont intégrés dans la
			// page au lieu d'être demandés un par un : moins de requêtes qui bloquent l'affichage.
			// Le gros CSS de l'app (Tailwind) reste un fichier à part, gardé en cache par le navigateur.
			inlineStyleThreshold: 5000,
			// 🔒 CSP : la liste des sources que le navigateur a le droit de charger. Pour l'instant en
			// « report-only » : rien n'est bloqué, chaque écart est signalé (console + logs « [csp] »
			// via /api/csp-report). Une fois les logs propres, on passera `reportOnly` en `directives`.
			// Les adresses du stockage des médias (R2) sont ajoutées au démarrage par hooks.server.ts.
			csp: {
				mode: 'auto', // SvelteKit ajoute un nonce à ses propres scripts
				directives: {
					// Celle-ci est appliquée dès maintenant : personne ne peut afficher le site dans une iframe
					'frame-ancestors': ['none']
				},
				reportOnly: {
					'default-src': ['self'],
					// Svelte pose onload/onerror="this.__e=event" sur les <img> qui écoutent leur chargement
					// (rejoué après l'hydratation). 'unsafe-hashes' + le hash autorise CE code précis
					// seulement, aucun autre attribut onclick=… : ce n'est pas un 'unsafe-inline'
					'script-src': [
						'self',
						'unsafe-hashes',
						'sha256-7dQwUgLau1NFCCGjfn9FsYptB6ZtWxJin6VohGIu20I='
					],
					// unsafe-inline : les attributs style="" et les transitions de Svelte (courant et admis)
					'style-src': ['self', 'unsafe-inline'],
					// data:/blob: : aperçus locaux et icônes ; tile.openstreetmap.org : la carte du dashboard
					'img-src': ['self', 'data:', 'blob:', 'https://*.tile.openstreetmap.org'],
					'font-src': ['self'],
					// data.geopf.fr : l'adresse retrouvée depuis la position (SOS)
					'connect-src': ['self', 'https://data.geopf.fr'],
					'media-src': ['self', 'blob:'],
					'object-src': ['self'],
					'frame-src': ['self'],
					// le lecteur PDF (pdf.js) travaille dans un worker
					'worker-src': ['self', 'blob:'],
					'form-action': ['self'],
					'base-uri': ['self'],
					'frame-ancestors': ['none'],
					'report-uri': ['/api/csp-report']
				}
			}
			// 🆕 Plus d'option `alias` (dépréciée en SvelteKit 3) : les imports passent par
			// « #lib/… », déclaré dans le champ "imports" de package.json (standard Node)
		})
	],
	server: { fs: { allow: ['static'] } }
});
