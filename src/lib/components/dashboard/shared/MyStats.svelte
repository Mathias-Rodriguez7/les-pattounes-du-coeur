<script lang="ts">
	import type { PageData } from '../../../../routes/(app)/dashboard/$types';
	import MyStatsCard, { type StatRow } from './MyStatsCard.svelte';
	import {
		Cat,
		ClipboardCheck,
		HeartHandshake,
		HousePlus,
		Megaphone,
		TreePine,
		Users
	} from '@lucide/svelte';

	// « Mes stats », selon le rôle. L'admin bascule entre sa vue admin et sa vue bénévole
	// avec le même interrupteur que ses tâches.
	interface Props {
		stats: PageData['myStats'];
		view: 'VOLUNTEER' | 'COMMUNICATION' | 'ADMIN';
	}

	let { stats, view }: Props = $props();

	const year = new Date().getFullYear();
	const plural = (count: number, one: string, many: string) => (count > 1 ? many : one);

	const volunteer = $derived(stats.volunteer);
	const communication = $derived(stats.communication);
	const admin = $derived(stats.admin);

	/** « en 6 j en moyenne » ; rien tant qu'aucune n'est terminée */
	const average = (days: number | null, verb: string) =>
		days === null ? undefined : `${verb} en ${days} j en moyenne`;

	// ----- Le bilan de bénévole : le sien (manager, communication, l'admin en vue « Bénévole ») -----
	const volunteerRows = $derived<StatRow[]>(
		volunteer
			? [
					{
						id: 'followed',
						label: plural(volunteer.catsFollowed, "Chat que j'ai géré", "Chats que j'ai gérés"),
						value: volunteer.catsFollowed,
						icon: Cat,
						tone: 'bg-blue-100 text-blue-700'
					},
					{
						id: 'adopted',
						label: plural(
							volunteer.adoptions.year,
							"Chat que j'ai fait adopter",
							"Chats que j'ai fait adopter"
						),
						value: volunteer.adoptions.year,
						icon: HeartHandshake,
						tone: 'bg-pink-100 text-pink-700'
					},
					{
						id: 'forms',
						label: plural(volunteer.formsProcessed, 'Candidature traitée', 'Candidatures traitées'),
						value: volunteer.formsProcessed,
						icon: ClipboardCheck,
						tone: 'bg-violet-100 text-violet-700'
					}
				]
			: []
	);

	// ----- Communication : son bilan de bénévole + les publications de l'année -----
	const communicationRows = $derived<StatRow[]>(
		communication
			? [
					...volunteerRows,
					{
						id: 'published',
						label: plural(communication.published.year, 'Publication', 'Publications'),
						hint: 'chats mis en ligne',
						value: communication.published.year,
						icon: Megaphone,
						tone: 'bg-teal-100 text-teal-700'
					}
				]
			: []
	);

	// ----- Admin : le bilan de l'asso -----
	const adminRows = $derived<StatRow[]>(
		admin
			? [
					{
						id: 'host-forms',
						label: plural(admin.hostForms.count, 'Candidature FA', 'Candidatures FA'),
						hint: average(admin.hostForms.averageDays, 'traitées'),
						value: admin.hostForms.count,
						icon: HousePlus,
						tone: 'bg-pink-100 text-pink-700'
					},
					{
						id: 'volunteer-forms',
						label: plural(
							admin.volunteerForms.count,
							'Candidature bénévole',
							'Candidatures bénévole'
						),
						hint: average(admin.volunteerForms.averageDays, 'traitées'),
						value: admin.volunteerForms.count,
						icon: Users,
						tone: 'bg-violet-100 text-violet-700'
					},
					{
						id: 'cats-in',
						label: plural(admin.catsIn, "Chat entré dans l'asso", "Chats entrés dans l'asso"),
						value: admin.catsIn,
						icon: Cat,
						tone: 'bg-blue-100 text-blue-700'
					},
					{
						id: 'adoptions',
						label: plural(admin.adoptions.count, 'Adoption', 'Adoptions'),
						hint: average(admin.adoptions.averageDays, 'adoptés'),
						value: admin.adoptions.count,
						icon: HeartHandshake,
						tone: 'bg-teal-100 text-teal-700'
					},
					{
						id: 'free',
						label: plural(admin.freeCats, 'Chat libre', 'Chats libres'),
						value: admin.freeCats,
						icon: TreePine,
						tone: 'bg-amber-100 text-amber-800'
					}
				]
			: []
	);
</script>

{#if view === 'ADMIN' && admin}
	<MyStatsCard
		since={stats.since}
		rows={adminRows}
		series={[
			{
				label: 'Reçues',
				byMonth: admin.received.byMonth,
				barClass: 'bg-amber-300',
				currentClass: 'bg-amber-500'
			},
			{
				label: 'Traitées',
				byMonth: admin.processed.byMonth,
				barClass: 'bg-teal-300',
				currentClass: 'bg-teal-600'
			}
		]}
	>
		{#snippet headline()}
			<span class="text-teal-600">
				{admin.newHosts}
				FA et {admin.newVolunteers}
				{plural(admin.newVolunteers, 'bénévole', 'bénévoles')}
			</span>
			{plural(admin.newHosts + admin.newVolunteers, 'accueillie', 'accueillis')} cette année
		{/snippet}
		{#snippet summary()}
			En {year} :
			<span class="font-semibold text-foreground">{admin.received.year}</span>
			{plural(admin.received.year, 'candidature reçue', 'candidatures reçues')},
			<span class="font-semibold text-foreground">{admin.processed.year}</span>
			{plural(admin.processed.year, 'traitée', 'traitées')}
		{/snippet}
	</MyStatsCard>
{:else if view === 'COMMUNICATION' && communication}
	<MyStatsCard
		since={stats.since}
		rows={communicationRows}
		series={[
			{
				label: 'Publiés',
				byMonth: communication.published.byMonth,
				barClass: 'bg-violet-300',
				currentClass: 'bg-violet-500'
			},
			{
				label: 'Adoptés',
				byMonth: communication.adoptions.byMonth,
				barClass: 'bg-pink-300',
				currentClass: 'bg-pink-500'
			}
		]}
	>
		{#snippet headline()}
			<span class="text-violet-600">
				{communication.published.year}
				{plural(communication.published.year, 'chat publié', 'chats publiés')}
			</span>
			cette année, {communication.publishedAdopted} déjà {plural(
				communication.publishedAdopted,
				'adopté',
				'adoptés'
			)}
		{/snippet}
		{#snippet summary()}
			Ce mois-ci :
			<span class="font-semibold text-foreground">{communication.published.month}</span>
			{plural(communication.published.month, 'publié', 'publiés')},
			<span class="font-semibold text-foreground">{communication.adoptions.month}</span>
			{plural(communication.adoptions.month, 'adopté', 'adoptés')}
		{/snippet}
	</MyStatsCard>
{:else if volunteer}
	<MyStatsCard
		since={stats.since}
		rows={volunteerRows}
		series={[
			{
				label: 'Pris en gestion',
				byMonth: volunteer.catsTaken.byMonth,
				barClass: 'bg-blue-300',
				currentClass: 'bg-blue-500'
			},
			{
				label: 'Adoptés',
				byMonth: volunteer.adoptions.byMonth,
				barClass: 'bg-pink-300',
				currentClass: 'bg-pink-500'
			}
		]}
	>
		{#snippet headline()}
			{#if volunteer.adoptionsTotal > 0}
				<span class="text-pink-600">
					{volunteer.adoptionsTotal}
					{plural(volunteer.adoptionsTotal, 'chat adopté', 'chats adoptés')}
				</span>
				grâce à toi
			{:else}
				Ta première adoption arrive bientôt
			{/if}
		{/snippet}
		{#snippet summary()}
			En {year} :
			<span class="font-semibold text-foreground">{volunteer.catsTaken.year}</span>
			pris en gestion,
			<span class="font-semibold text-foreground">{volunteer.adoptions.year}</span>
			{plural(volunteer.adoptions.year, 'adopté', 'adoptés')}
			{#if volunteer.adoptionsDelta !== 0}
				·
				<span class={volunteer.adoptionsDelta > 0 ? 'text-green-700' : ''}>
					{volunteer.adoptionsDelta > 0 ? '+' : ''}{volunteer.adoptionsDelta} par rapport à {year -
						1}
				</span>
			{/if}
		{/snippet}
	</MyStatsCard>
{/if}
