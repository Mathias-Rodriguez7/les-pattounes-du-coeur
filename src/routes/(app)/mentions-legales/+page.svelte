<script lang="ts">
	import { PAGE_INNER, PAGE_OUTER } from '#lib/constants/layout.ts';
	import Seo from '#lib/components/seo/Seo.svelte';
	import { resolve } from '$app/paths';
	import PageHeader from '#lib/components/layout/PageHeader.svelte';
	import LegalValue from '#lib/components/legal/LegalValue.svelte';
	import { LEGAL } from '#lib/constants/legal.ts';
	import { fade, fly } from '#lib/utils/motion.ts';

	// Les mentions obligatoires seulement (LCEN, art. 1-1) : l'éditeur, sa directrice de la
	// publication, l'hébergeur. Les valeurs sont dans constants/legal.ts
	const { publisher, host } = LEGAL;
</script>

<Seo
	title="Mentions légales – Les Pattounes du Cœur"
	description="Mentions légales du site des Pattounes du Cœur."
/>

<div in:fade={{ duration: 200 }} class={PAGE_OUTER}>
	<div in:fly={{ y: 20, duration: 300 }} class={`${PAGE_INNER} flex flex-col gap-6`}>
		<PageHeader title="Mentions légales" subtitle="Qui édite et héberge ce site." />

		<section class="space-y-2 rounded-2xl bg-card p-6 shadow-sm">
			<h2 class="text-lg font-semibold">Éditeur du site</h2>
			<ul class="list-disc space-y-1 pl-5 text-sm">
				<li>{publisher.name}, {publisher.form.toLowerCase()}</li>
				<li>Siège social : <LegalValue value={publisher.address} label="adresse du siège" /></li>
				<li>
					Email :
					<a href="mailto:{publisher.email}" class="text-primary-text underline">
						{publisher.email}
					</a>
				</li>
				<li>Téléphone : <LegalValue value={publisher.phone} label="numéro de téléphone" /></li>
				<li>
					Directrice de la publication :
					<LegalValue value={LEGAL.publicationDirector} label="nom de la présidente" />
				</li>
			</ul>
		</section>

		<section class="space-y-2 rounded-2xl bg-card p-6 shadow-sm">
			<h2 class="text-lg font-semibold">Hébergeur</h2>
			<ul class="list-disc space-y-1 pl-5 text-sm">
				<li><LegalValue value={host.name} label="nom de l’hébergeur" /></li>
				<li><LegalValue value={host.address} label="adresse de l’hébergeur" /></li>
				<li>Téléphone : <LegalValue value={host.phone} label="téléphone de l’hébergeur" /></li>
			</ul>
		</section>

		<section class="space-y-2 rounded-2xl bg-card p-6 shadow-sm">
			<h2 class="text-lg font-semibold">Contenus et propriété intellectuelle</h2>
			<p class="text-sm">
				Les textes, photos et illustrations de ce site appartiennent à l’association ou à leurs
				auteurs (les illustratrices sont citées en bas de chaque page). Toute reproduction sans
				autorisation est interdite. Pour signaler un contenu ou demander une correction, écrivez à
				<a href="mailto:{publisher.email}" class="text-primary-text underline">{publisher.email}</a
				>.
			</p>
		</section>

		<section class="space-y-2 rounded-2xl bg-card p-6 shadow-sm">
			<h2 class="text-lg font-semibold">Données personnelles</h2>
			<p class="text-sm">
				Ce que nous faisons des informations que vous nous confiez est expliqué sur la page
				<a href={resolve('confidentialite')} class="text-primary-text underline">Confidentialité</a
				>.
			</p>
		</section>

		<p class="text-xs text-muted-foreground">
			Dernière mise à jour : {LEGAL.updatedAt} ·
			<a href={resolve('confidentialite')} class="underline">Confidentialité</a>
		</p>
	</div>
</div>
