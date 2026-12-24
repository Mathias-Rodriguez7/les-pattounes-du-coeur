<script lang="ts">
	import { resolve } from '$app/paths';

	// Sous chaque formulaire public, juste avant l'envoi : la ligne d'information du RGPD (1er niveau,
	// recommandation CNIL), qui renvoie à la page Confidentialité pour le reste
</script>

<p class="text-xs text-muted-foreground">
	Les Pattounes du Cœur utilisent ces informations uniquement pour traiter votre demande. Vos droits
	et le détail :
	<a href={resolve('confidentialite')} target="_blank" class="text-primary-text underline"
		>Confidentialité (nouvel onglet)</a
	>.
</p>
