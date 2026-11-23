<script lang="ts">
	import EntityLink from '#lib/components/links/EntityLink.svelte';
	import { Badge } from '#lib/components/ui/badge/index.ts';
	import BlacklistBadge from '#lib/components/blacklist/BlacklistBadge.svelte';
	import { Button } from '#lib/components/ui/button/index.ts';
	import Icon from '#lib/components/Icon.svelte';
	import { CalendarDays, Cat, CirclePause, House } from '@lucide/svelte';
	import PanelHeader from '#lib/components/panels/PanelHeader.svelte';
	import PanelMetaItem from '#lib/components/panels/PanelMetaItem.svelte';
	import NewHostDialog from '#lib/components/hosts/NewHostDialog.svelte';
	import { personDataFromProfil } from '#lib/person/personForm.ts';
	import { getGradientStyle } from '#lib/utils/iconThemes.ts';
	import { formatAge } from '#lib/utils/age.ts';
	import { formatDateNum } from '#lib/utils/date.ts';
	import { VOLUNTEER_ROLE_OPTIONS, roleColors } from '#lib/constants/volunteer.ts';
	import { STATUS_CONFIG } from '#lib/types/index.ts';
	import type { VolunteerWithRelations } from '#lib/types/volunteer.ts';

	// En-tête de la fiche d'un bénévole (l'en-tête commun des fiches) : statut, nom, âge, rôle,
	// depuis quand, ses chats suivis, sa pause, « Créer son profil FA », le crayon
	interface Props {
		volunteer: VolunteerWithRelations;
		/** Le bouton « Modifier » n'est proposé qu'à l'admin */
		isAdmin: boolean;
		/** Clic sur « Modifier » : VolunteerPanel passe en mode édition */
		onEdit: () => void;
	}

	let { volunteer, isAdmin, onEdit }: Props = $props();

	const fullName = $derived(`${volunteer.profil.firstName} ${volunteer.profil.lastName}`);
	// Sa blacklist active (0 ou 1), chargée par la page Bénévoles
	const blacklist = $derived(volunteer.profil.blacklists?.[0] ?? null);
	const currentStatus = $derived(
		volunteer.actif && volunteer.actif in STATUS_CONFIG
			? STATUS_CONFIG[volunteer.actif]
			: STATUS_CONFIG.ACTIVE
	);
	const roleLabel = $derived(
		VOLUNTEER_ROLE_OPTIONS.find((r) => r.value === volunteer.role)?.label ?? volunteer.role
	);
	const isOnBreak = $derived(
		volunteer.actif === 'BREAK' && !!(volunteer.breakStart || volunteer.breakEnd)
	);

	// Le badge du statut, de la couleur de sa tuile
	const STATUS_BADGE: Record<string, string> = {
		ACTIVE: 'bg-green-100 text-green-800',
		BREAK: 'bg-orange-100 text-orange-800',
		STOP: 'bg-gray-100 text-gray-700'
	};
	// Ses chats suivis en ce moment : pas encore adoptés (ni libres, ni décédés)
	const activeCats = $derived(
		volunteer.cats.filter(({ cat }) => cat.status === 'AVAILABLE' || cat.status === 'SOCIALIZE')
			.length
	);
	const monthYear = (date: Date | string) =>
		new Date(date).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
	// L'admin peut lui créer un profil FA (si elle n'en a pas, et n'est pas blacklistée)
	const canBecomeHost = $derived(isAdmin && !volunteer.profil.host && !blacklist);

	// Devenir FA (admin) : le dialogue de création, pré-rempli avec SON profil
	let becomeHostOpen = $state(false);
	const personData = $derived(personDataFromProfil(volunteer.profil));
</script>

<PanelHeader
	title={fullName}
	onEdit={isAdmin ? onEdit : undefined}
	editLabel="Modifier le bénévole"
	hasActions={canBecomeHost}
	actionsInline
>
	{#snippet avatar()}
		<!-- La tuile de statut (en activité, en pause, arrêtée) -->
		{#key volunteer.actif}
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
		{#if volunteer.profil.birthDate}
			<Badge class="bg-blue-100 text-blue-700">{formatAge(volunteer.profil.birthDate)}</Badge>
		{/if}
		{#if volunteer.profil.host}
			<!-- L'étoile mène à sa fiche FA (admin) -->
			<EntityLink
				kind="host"
				id={volunteer.profil.host.id}
				title="Ce bénévole est aussi famille d'accueil : ouvrir sa fiche FA"
			>
				<Icon name="star" iconClass="size-5 text-amber-500 fill-amber-500" />
			</EntityLink>
		{/if}
	{/snippet}
	{#snippet badges()}
		<Badge class={STATUS_BADGE[volunteer.actif ?? 'ACTIVE'] ?? STATUS_BADGE.ACTIVE}>
			{currentStatus.label}
		</Badge>
		<Badge class={roleColors[volunteer.role] || 'bg-gray-100 text-gray-800'}>{roleLabel}</Badge>
		{#if blacklist}
			<BlacklistBadge {blacklist} />
		{/if}
	{/snippet}
	{#snippet meta()}
		<PanelMetaItem icon={CalendarDays}
			>Bénévole depuis {monthYear(volunteer.createdAt)}</PanelMetaItem
		>
		<PanelMetaItem icon={Cat}>
			{activeCats === 0
				? 'Aucun chat suivi'
				: `${activeCats} chat${activeCats > 1 ? 's' : ''} suivi${activeCats > 1 ? 's' : ''}`}
		</PanelMetaItem>
		<!-- La pause : une simple info (date de fin vide = « ∞ ») -->
		{#if isOnBreak}
			<PanelMetaItem icon={CirclePause}>
				Pause {volunteer.breakStart ? `du ${formatDateNum(volunteer.breakStart)}` : ''}
				→ {volunteer.breakEnd ? formatDateNum(volunteer.breakEnd) : '∞'}
			</PanelMetaItem>
		{/if}
	{/snippet}
	{#snippet actions()}
		<Button variant="outline" size="sm" onclick={() => (becomeHostOpen = true)}>
			<House class="size-4" />
			Créer son profil FA
		</Button>
	{/snippet}
</PanelHeader>

{#if isAdmin && !volunteer.profil.host}
	<NewHostDialog bind:open={becomeHostOpen} initialData={personData} fromProfile />
{/if}
