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
			inlineStyleThreshold: 5000
			// 🆕 Plus d'option `alias` (dépréciée en SvelteKit 3) : les imports passent par
			// « #lib/… », déclaré dans le champ "imports" de package.json (standard Node)
		})
	],
	server: { fs: { allow: ['static'] } }
});
