<script lang="ts">
	import { PAGE_INNER, PAGE_OUTER } from '#lib/constants/layout.ts';
	import Seo from '#lib/components/seo/Seo.svelte';
	import { resolve } from '$app/paths';
	import PageHeader from '#lib/components/layout/PageHeader.svelte';
	import LegalValue from '#lib/components/legal/LegalValue.svelte';
	import { LEGAL, RETENTION } from '#lib/constants/legal.ts';
	import { fade, fly } from '#lib/utils/motion.ts';
	import { analyticsEnabled } from '#lib/analytics/umami.ts';

	const contact = LEGAL.privacyContact;

	// Ce que chaque formulaire demande, et pourquoi
	const FORMS = [
		{
			name: 'Demande d’adoption',
			data: 'identité, coordonnées, date de naissance, adresse, logement, animaux et enfants du foyer, chat souhaité',
			why: 'étudier la demande et trouver le chat adapté à votre foyer'
		},
		{
			name: 'Candidature famille d’accueil',
			data: 'identité, coordonnées, date de naissance, adresse, logement, animaux du foyer, disponibilités, expérience',
			why: 'étudier la candidature et vous confier des chats'
		},
		{
			name: 'Candidature bénévole',
			data: 'identité, coordonnées, date de naissance, adresse, expérience, disponibilités, motivation',
			why: 'étudier la candidature et organiser les missions'
		},
		{
			name: 'Signalement SOS',
			data: 'identité, coordonnées, lieu du chat (adresse ou position GPS si vous l’autorisez), description',
			why: 'intervenir auprès du chat et vous recontacter'
		},
		{
			name: 'Chat perdu',
			data: 'identité, coordonnées, description du chat, lieu et date de la perte',
			why: 'diffuser l’avis et vous prévenir si le chat est retrouvé'
		},
		{
			name: 'Demande de partenariat',
			data: 'identité, coordonnées, structure, présentation du projet',
			why: 'répondre à votre proposition'
		}
	];
</script>

<Seo
	title="Confidentialité – Les Pattounes du Cœur"
	description="Comment Les Pattounes du Cœur utilisent et protègent vos données personnelles."
/>

<div in:fade={{ duration: 200 }} class={PAGE_OUTER}>
	<div in:fly={{ y: 20, duration: 300 }} class={`${PAGE_INNER} flex flex-col gap-6`}>
		<PageHeader
			title="Confidentialité"
			subtitle="Ce que nous faisons des informations que vous nous confiez."
		/>

		<section class="space-y-2 rounded-2xl bg-card p-6 shadow-sm">
			<h2 class="text-lg font-semibold">Qui est responsable de vos données ?</h2>
			<p class="text-sm">
				L’association {LEGAL.publisher.name}, représentée par
				<LegalValue value={LEGAL.publicationDirector} label="nom de la présidente" />. Pour toute
				question : <a href="mailto:{contact}" class="text-primary-text underline">{contact}</a>.
			</p>
		</section>

		<section class="space-y-3 rounded-2xl bg-card p-6 shadow-sm">
			<h2 class="text-lg font-semibold">Ce que nous collectons, et pourquoi</h2>
			<p class="text-sm">
				Uniquement ce que vous saisissez dans nos formulaires. Nous ne demandons que ce qui sert à
				traiter votre demande.
			</p>
			<ul class="space-y-2 text-sm">
				{#each FORMS as form (form.name)}
					<li>
						<strong>{form.name}</strong> : {form.data}.
						<span class="text-muted-foreground">Pour {form.why}.</span>
					</li>
				{/each}
			</ul>
			<p class="text-sm">
				Vos données sont lues par les bénévoles de l’association qui traitent votre demande. Elles
				ne sont <strong>jamais vendues ni cédées</strong>, et ne servent pas à de la publicité.
			</p>
		</section>

		<section class="space-y-2 rounded-2xl bg-card p-6 shadow-sm">
			<h2 class="text-lg font-semibold">Combien de temps nous les gardons</h2>
			<ul class="divide-y text-sm">
				{#each RETENTION as row (row.data)}
					<li class="flex flex-col gap-1 py-2 sm:flex-row sm:justify-between sm:gap-6">
						<span>{row.data}</span>
						<span class="shrink-0 font-medium">{row.duration}</span>
					</li>
				{/each}
			</ul>
			<p class="text-sm text-muted-foreground">
				Passé ce délai, elles sont supprimées ou rendues anonymes.
			</p>
		</section>

		<section class="space-y-2 rounded-2xl bg-card p-6 shadow-sm">
			<h2 class="text-lg font-semibold">Où elles sont stockées</h2>
			<ul class="space-y-1 text-sm">
				<li>
					Le site et sa base de données : chez
					<LegalValue value={LEGAL.host.name} label="nom de l’hébergeur" />.
				</li>
				<li>
					Les photos et documents : chez Cloudflare (Cloudflare R2), dans des espaces de stockage
					situés dans l’Union européenne.
				</li>
				<li>
					Les emails que le site envoie (confirmations, notifications) : via Brevo, société
					française.
				</li>
				<li>
					Si vous utilisez « utiliser ma position » dans un signalement SOS, votre position est
					envoyée au service d’adresses de l’IGN (Géoplateforme) pour trouver l’adresse la plus
					proche.
				</li>
			</ul>
		</section>

		<section class="space-y-2 rounded-2xl bg-card p-6 shadow-sm">
			<h2 class="text-lg font-semibold">Cookies et mesure d’audience</h2>
			<p class="text-sm">
				Le site n’utilise <strong>aucun cookie publicitaire</strong>. Le seul cookie sert à garder
				les bénévoles connecté·es à l’outil de gestion ; il est indispensable et ne demande donc pas
				votre accord. Les dons se font sur HelloAsso ou Teaming, qui ont leur propre politique de
				confidentialité.
			</p>
			{#if analyticsEnabled}
				<p class="text-sm">
					Pour savoir quelles pages sont consultées, nous comptons les visites avec
					<strong>Umami</strong>, installé sur notre propre serveur : <strong>sans cookie</strong>,
					sans vous suivre d’un site à l’autre, et uniquement en statistiques anonymes (nombre de
					visites, pages vues, type d’appareil, pays, site d’où vous venez). Ces statistiques ne
					servent qu’à améliorer le site et ne sont partagées avec personne.
				</p>
			{/if}
		</section>

		<section class="space-y-2 rounded-2xl bg-card p-6 shadow-sm">
			<h2 class="text-lg font-semibold">Vos droits</h2>
			<p class="text-sm">
				Vous pouvez à tout moment demander à <strong>consulter</strong>, <strong>corriger</strong>
				ou <strong>supprimer</strong> vos données, vous opposer à leur utilisation ou en demander
				une copie. Écrivez à
				<a href="mailto:{contact}" class="text-primary-text underline">{contact}</a> : nous répondons
				sous un mois.
			</p>
			<p class="text-sm">
				Si vous estimez que vos droits ne sont pas respectés, vous pouvez saisir la CNIL (<a
					href="https://www.cnil.fr/fr/plaintes"
					target="_blank"
					rel="noopener noreferrer"
					class="text-primary-text underline"
					>cnil.fr<span class="sr-only"> (nouvel onglet)</span></a
				>).
			</p>
		</section>

		<p class="text-xs text-muted-foreground">
			Dernière mise à jour : {LEGAL.updatedAt} ·
			<a href={resolve('mentions-legales')} class="underline">Mentions légales</a>
		</p>
	</div>
</div>
