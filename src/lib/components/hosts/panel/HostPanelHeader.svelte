<script lang="ts">
	import EntityLink from '#lib/components/links/EntityLink.svelte';
	import { isInHome } from '#lib/constants/placement.ts';
	import { Badge } from '#lib/components/ui/badge/index.ts';
	import BlacklistBadge from '#lib/components/blacklist/BlacklistBadge.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import { CalendarDays, Cat, CirclePause } from '@lucide/svelte';
	import PanelHeader from '#lib/components/panels/PanelHeader.svelte';
	import PanelMetaItem from '#lib/components/panels/PanelMetaItem.svelte';
	import SendApplicationFormButton from '#lib/components/forms/SendApplicationFormButton.svelte';
	import { getGradientStyle } from '#lib/utils/iconThemes.ts';
	import { formatAge } from '#lib/utils/age.ts';
	import { formatDateNum } from '#lib/utils/date.ts';
	import { STATUS_CONFIG, TYPE_COLORS } from '#lib/constants/host.ts';
	import type { HostFull } from '#lib/types/host.ts';
	import {
		isPlaceholderEmail,
		missingContact,
		missingContactLabel
	} from '#lib/person/placeholderContact.ts';

	// En-tête de la fiche d'une FA (l'en-tête commun des fiches) : statut, nom, âge, badges,
	// depuis quand, ses chats du moment, sa pause, « Envoyer le formulaire bénévole », le crayon
	interface Props {
		host: HostFull;
		/** Le bouton « Modifier » n'est proposé qu'à l'admin */
		isAdmin: boolean;
		/** Clic sur « Modifier » : HostPanel passe en mode édition */
		onEdit: () => void;
	}

	let { host, isAdmin, onEdit }: Props = $props();

	// Devenir bénévole (admin) : le dialogue de création, pré-rempli avec SON profil

	const fullName = $derived(`${host.profil.firstName} ${host.profil.lastName}`);
	// Sa blacklist active (0 ou 1), chargée avec la FA (hostFullArgs)
	const blacklist = $derived(host.profil.blacklists[0] ?? null);
	const currentStatus = $derived(
		host.actif && host.actif in STATUS_CONFIG ? STATUS_CONFIG[host.actif] : STATUS_CONFIG.ACTIVE
	);
	// Le type peut ne pas être renseigné en base
	const typeInfo = $derived(host.type ? TYPE_COLORS[host.type] : null);
	const isOnBreak = $derived(host.actif === 'BREAK' && !!(host.breakStart || host.breakEnd));

	// Le badge du statut, de la couleur de sa tuile
	const STATUS_BADGE: Record<string, string> = {
		ACTIVE: 'bg-green-100 text-green-800',
		BREAK: 'bg-orange-100 text-orange-800',
		STOP: 'bg-gray-100 text-gray-700'
	};
	// Ses chats en ce moment : placements en place ou en pause (pas les propositions)
	const activeCats = $derived(host.placements.filter((p) => isInHome(p.status)).length);
	const monthYear = (date: Date | string) =>
		new Date(date).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
	// L'admin peut lui envoyer le formulaire bénévole (si elle ne l'est pas, et n'est pas blacklistée)
	// Sans vrai email, on ne peut rien lui envoyer
	const canBecomeVolunteer = $derived(
		isAdmin && !host.profil.volunteer && !blacklist && !isPlaceholderEmail(host.profil.email)
	);
	// Reprise des Sheets sans téléphone ou sans email
	const missing = $derived(missingContact(host.profil));
</script>

<PanelHeader
	title={fullName}
	onEdit={isAdmin ? onEdit : undefined}
	editLabel="Modifier la famille d’accueil"
	hasActions={canBecomeVolunteer}
	actionsInline
>
	{#snippet avatar()}
		<!-- La tuile de statut (en activité, en pause, arrêtée) -->
		{#key host.actif}
			<Icon
				name={currentStatus.icon}
				withWrapper={true}
				wrapperClass="flex size-12 shrink-0 items-center justify-center rounded-2xl text-white shadow-md"
				style="background: {getGradientStyle(currentStatus.theme)}"
				iconClass="size-6"
			/>
		{/key}
	{/snippet}
	{#snippet titleExtra()}
		{#if host.profil.birthDate}
			<Badge class="bg-blue-100 text-blue-700">{formatAge(host.profil.birthDate)}</Badge>
		{/if}
		{#if host.profil.volunteer}
			<!-- L'étoile mène à sa fiche bénévole (admin) -->
			<EntityLink
				kind="volunteer"
				id={host.profil.volunteer.id}
				title="Cette FA est aussi bénévole : ouvrir sa fiche bénévole"
			>
				<Icon name="star" iconClass="size-5 text-amber-500 fill-amber-500" />
			</EntityLink>
		{/if}
	{/snippet}
	{#snippet badges()}
		<Badge class={STATUS_BADGE[host.actif ?? 'ACTIVE'] ?? STATUS_BADGE.ACTIVE}>
			{currentStatus.label}
		</Badge>
		<Badge class={typeInfo?.color ?? 'bg-gray-100 text-gray-800'}>
			{typeInfo?.label ?? 'Type non renseigné'}
		</Badge>
		<Badge class={host.isAvailable ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}>
			{host.isAvailable ? 'Disponible' : 'Non disponible'}
		</Badge>
		{#if blacklist}
			<BlacklistBadge {blacklist} />
		{/if}
		<!-- Elle a demandé à ne plus être FA (depuis son profil bénévole) -->
		{#if missing.length > 0}
			<Badge class="bg-amber-100 text-amber-800" title="Manque : {missingContactLabel(missing)}">
				Coordonnées à compléter
			</Badge>
		{/if}
		{#if host.stopRequestedAt}
			<Badge class="bg-amber-100 text-amber-800">
				Arrêt demandé le {formatDateNum(host.stopRequestedAt)}
			</Badge>
		{/if}
	{/snippet}
	{#snippet meta()}
		<PanelMetaItem icon={CalendarDays}>FA depuis {monthYear(host.createdAt)}</PanelMetaItem>
		<PanelMetaItem icon={Cat}>
			{activeCats === 0
				? 'Aucun chat en ce moment'
				: `${activeCats} chat${activeCats > 1 ? 's' : ''} en ce moment`}
		</PanelMetaItem>
		<!-- La pause : une simple info (date de fin vide = « ∞ ») -->
		{#if isOnBreak}
			<PanelMetaItem icon={CirclePause}>
				Pause {host.breakStart ? `du ${formatDateNum(host.breakStart)}` : ''}
				→ {host.breakEnd ? formatDateNum(host.breakEnd) : '∞'}
			</PanelMetaItem>
		{/if}
	{/snippet}
	{#snippet actions()}
		<SendApplicationFormButton
			profilId={host.profil.id}
			kind="VOLUNTEER"
			firstName={host.profil.firstName}
			email={host.profil.email}
		/>
	{/snippet}
</PanelHeader>
