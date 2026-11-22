<script lang="ts">
	// Une empreinte de patte : la signature du site (chemin de la navbar, page active).
	// Décorative : invisible pour les lecteurs d'écran. Prend la couleur du texte (currentColor).
	let { class: className = '' }: { class?: string } = $props();
</script>

<svg viewBox="-7 -7 14 14" aria-hidden="true" class={className}>
	<g fill="currentColor">
		<ellipse cx="0" cy="2.5" rx="3.6" ry="3" />
		<circle cx="-3.4" cy="-2" r="1.4" />
		<circle cx="-1.2" cy="-3.8" r="1.4" />
		<circle cx="1.4" cy="-3.8" r="1.4" />
		<circle cx="3.6" cy="-1.8" r="1.4" />
	</g>
</svg>
