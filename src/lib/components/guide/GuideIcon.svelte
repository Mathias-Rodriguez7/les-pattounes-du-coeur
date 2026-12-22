<script lang="ts">
	import { GUIDE_ICONS, type GuideIconName } from './guideIcons.ts';

	// L'icône d'un thème ou d'une étape du guide (le contenu ne garde que son nom)
	let { name, class: className = 'size-5' }: { name: GuideIconName; class?: string } = $props();

	const Icon = $derived(GUIDE_ICONS[name]);
</script>

<Icon class={className} aria-hidden="true" />
