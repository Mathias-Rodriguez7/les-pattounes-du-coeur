<script lang="ts">
	import { PAGE_INNER, PAGE_OUTER } from '#lib/constants/layout.ts';
	import Seo from '#lib/components/seo/Seo.svelte';
	import { resolve } from '$app/paths';
	import PageHeader from '#lib/components/layout/PageHeader.svelte';
	import LegalValue from '#lib/components/legal/LegalValue.svelte';
	import { BLACKLIST_RETENTION, LEGAL, TREATMENTS } from '#lib/constants/legal.ts';
	import { fade, fly } from '#lib/utils/motion.ts';

	// Ce que le RGPD demande de dire (art. 13), et rien de plus : qui, pourquoi, sur quelle base,
	// combien de temps, qui y a accès, le transfert hors UE, la liste des personnes exclues, les droits.
	// Les formulaires y renvoient par une ligne (FormPrivacyNotice).
	const contact = LEGAL.privacyContact;
</script>

<Seo
	title="Confidentialité – Les Pattounes du Cœur"
	description="Comment Les Pattounes du Cœur utilisent et protègent vos données personnelles."
/>

{#snippet mail()}
	<a href="mailto:{contact}" class="text-primary-text underline">{contact}</a>
{/snippet}

<div in:fade={{ duration: 200 }} class={PAGE_OUTER}>
	<div in:fly={{ y: 20, duration: 300 }} class={`${PAGE_INNER} flex flex-col gap-6`}>
		<PageHeader
			title="Confidentialité"
			subtitle="Ce que nous faisons des informations que vous nous confiez."
		/>

		<section class="space-y-2 rounded-2xl bg-card p-6 shadow-sm">
			<h2 class="text-lg font-semibold">Qui est responsable de vos données ?</h2>
			<p class="text-sm">
				L’association {LEGAL.publisher.name}, représentée par sa présidente,
				<LegalValue value={LEGAL.publicationDirector} label="nom de la présidente" />. Contact :
				{@render mail()}.
			</p>
		</section>

		<section class="space-y-3 rounded-2xl bg-card p-6 shadow-sm">
			<h2 class="text-lg font-semibold">Ce que nous collectons, pourquoi, et combien de temps</h2>
			<p class="text-sm">
				Uniquement ce que vous saisissez dans nos formulaires. Les champs marqués d’un astérisque
				(*) sont obligatoires : sans eux, nous ne pouvons pas traiter votre demande.
			</p>
			<!-- Sur téléphone, le tableau défile sur le côté -->
			<div class="overflow-x-auto">
				<table class="w-full min-w-[36rem] text-left text-sm">
					<thead>
						<tr class="border-b-2">
							<th class="py-2 pr-3 font-semibold">Formulaire</th>
							<th class="py-2 pr-3 font-semibold">Pourquoi</th>
							<th class="py-2 pr-3 font-semibold">Base légale</th>
							<th class="py-2 font-semibold">Durée</th>
						</tr>
					</thead>
					<tbody>
						{#each TREATMENTS as row (row.form)}
							<tr class="border-b align-top">
								<td class="py-2 pr-3 font-medium">{row.form}</td>
								<td class="py-2 pr-3 text-muted-foreground">{row.why}</td>
								<td class="py-2 pr-3 text-muted-foreground">{row.basis}</td>
								<td class="py-2 text-muted-foreground">{row.duration}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
			<p class="text-sm">
				Bénévoles et familles d’accueil : votre fiche est gardée le temps de votre engagement, puis
				5 ans, pour organiser l’accueil et le suivi des chats. Passé ces délais, les données sont
				supprimées ou rendues anonymes.
			</p>
		</section>

		<section class="space-y-2 rounded-2xl bg-card p-6 shadow-sm">
			<h2 class="text-lg font-semibold">Qui peut les voir ?</h2>
			<ul class="list-disc space-y-1 pl-5 text-sm">
				<li>Les bénévoles de l’association qui traitent votre demande.</li>
				<li>
					I-CAD, le fichier national d’identification, lors d’une adoption (le changement de
					propriétaire y est obligatoire).
				</li>
				<li>
					Nos prestataires, qui n’agissent que sur nos instructions :
					<LegalValue value={LEGAL.host.name} label="nom de l’hébergeur" /> (site et base de données,
					Union européenne), Cloudflare (photos et documents, Union européenne), Brevo (emails, France),
					IGN (adresse à partir d’une position).
				</li>
			</ul>
			<p class="text-sm">Vos données ne sont jamais vendues ni cédées.</p>
		</section>

		<section class="space-y-2 rounded-2xl bg-card p-6 shadow-sm">
			<h2 class="text-lg font-semibold">Transfert hors de l’Union européenne</h2>
			<p class="text-sm">
				Cloudflare est une société américaine : un accès depuis les États-Unis ne peut être exclu.
				Ce transfert est encadré par le Data Privacy Framework UE–États-Unis, auquel Cloudflare
				adhère.
			</p>
		</section>

		<section class="space-y-2 rounded-2xl bg-card p-6 shadow-sm">
			<h2 class="text-lg font-semibold">
				La liste des personnes à qui l’association ne confie plus d’animal
			</h2>
			<p class="text-sm">
				Pour protéger les chats, l’association tient une liste des personnes à qui elle ne confie
				plus d’animal. Base légale : son intérêt légitime à protéger les animaux qu’elle place.
				Seules ses bénévoles y ont accès. Une personne inscrite en est informée et peut contester
				son inscription. Durée :
				<LegalValue value={BLACKLIST_RETENTION} label="durée, après l’avis du juriste" />.
			</p>
		</section>

		<section class="space-y-2 rounded-2xl bg-card p-6 shadow-sm">
			<h2 class="text-lg font-semibold">Vos droits</h2>
			<p class="text-sm">
				Vous pouvez consulter, corriger ou supprimer vos données, en limiter l’utilisation, vous y
				opposer ou en demander une copie. Si vous avez partagé votre position, vous pouvez retirer
				ce consentement à tout moment. Écrivez à {@render mail()} : nous répondons sous un mois.
			</p>
			<p class="text-sm">
				Si vous estimez que vos droits ne sont pas respectés, vous pouvez saisir la CNIL (<a
					href="https://www.cnil.fr/fr/plaintes"
					target="_blank"
					rel="noopener noreferrer"
					class="text-primary-text underline">cnil.fr (nouvel onglet)</a
				>).
			</p>
		</section>

		<p class="text-xs text-muted-foreground">
			Dernière mise à jour : {LEGAL.updatedAt} ·
			<a href={resolve('mentions-legales')} class="underline">Mentions légales</a>
		</p>
	</div>
</div>
