<script lang="ts">
	import Icon from '#lib/components/Icon.svelte';
	import { Badge } from '#lib/components/ui/badge/index.ts';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { BookmarkCheck, CalendarDays, Camera, Hash, Heart, HeartHandshake } from '@lucide/svelte';
	import PanelHeader from '#lib/components/panels/PanelHeader.svelte';
	import PanelMetaItem from '#lib/components/panels/PanelMetaItem.svelte';
	import CatAdopterCard from './CatAdopterCard.svelte';
	import CatReserveButton from './CatReserveButton.svelte';
	import FreeCatConvertDialog from '../free/FreeCatConvertDialog.svelte';
	import {
		statusLabel,
		getSexIcon,
		focalPointStyle,
		catAltText,
		catDisplayName
	} from '#lib/utils/catHelpers.ts';
	import { getAgeBadge } from '#lib/utils/age.ts';
	import { formatDateNum } from '#lib/utils/date.ts';
	import { getTrialInfo } from '#lib/utils/adoption.ts';
	import { ADOPTION_STATUS } from '#lib/constants/adoption.ts';
	import { publicMediaUrl } from '#lib/media/urls.ts';
	import type { CatAdoption, CatFull } from '#lib/types/cat.ts';

	// En-tête de la fiche d'un chat (l'en-tête commun des fiches) : sa photo, qui il est, où en
	// est son adoption, qui le suit, le crayon, et « Adopter ». Adopté : la carte Adoptant dessous
	interface Props {
		cat: CatFull;
		/** La dernière adoption du chat, s'il y en a une */
		adoption: CatAdoption | null;
		/** Adopté : le statut du chat ET une adoption existante */
		isAdopted: boolean;
		isAdmin: boolean;
		/** Admin, ou bénévole associée au chat */
		canManage: boolean;
		/** Le bouton « Adopter » est proposé */
		canAdopt: boolean;
		/** Clic sur la photo : CatPanel ouvre la galerie */
		onEditPhoto: () => void;
		/** Clic sur « Adopter » : CatPanel ouvre la fenêtre d'adoption */
		onAdopt: () => void;
		/** Chat déjà adopté sans adoption enregistrée (repris des anciens tableaux) :
		 *  le bouton « Enregistrer l'adoption » est proposé */
		canRecordAdoption?: boolean;
		onRecordAdoption?: () => void;
		/** Le crayon : modifier le chat */
		onEdit: () => void;
	}

	let {
		cat,
		adoption,
		isAdopted,
		isAdmin,
		canManage,
		canAdopt,
		onEditPhoto,
		onAdopt,
		canRecordAdoption = false,
		onRecordAdoption,
		onEdit
	}: Props = $props();

	// L'accord : « Arrivée le… », « Adoptée par… » pour une femelle
	const e = $derived(cat.sex === 'FEMALE' ? 'e' : '');

	// Photo principale : celle marquée isPrimary, sinon la première image
	const primaryMedia = $derived(cat.media.find((m) => m.file.type === 'IMAGE') ?? null);
	const primaryStyle = $derived(primaryMedia ? focalPointStyle(primaryMedia) : '');
	const sexIcon = $derived(getSexIcon(cat.sex));
	// Jours restants de l'essai : le badge passe en rouge « À finaliser » à la fin de l'essai
	const trial = $derived(adoption ? getTrialInfo(adoption) : null);
	import LoadingImage from '#lib/components/media/LoadingImage.svelte';
</script>

<PanelHeader
	title={catDisplayName(cat)}
	class="pl-0"
	contentClass="py-5"
	actionsInline
	hasActions={(cat.status === 'FREE' && canManage) || (canAdopt && !isAdopted) || canRecordAdoption}
	{onEdit}
	editLabel="Modifier le chat"
>
	{#snippet avatar()}
		<!-- Photo : collée au bord gauche, bord droit en arc de cercle -->
		<!-- Clic = galerie. Souris : icône au survol | Tactile : pastille toujours visible -->
		<button
			type="button"
			onclick={onEditPhoto}
			class="group relative min-h-35 w-38 shrink-0 self-stretch overflow-hidden rounded-r-[4rem] bg-muted sm:w-42"
			aria-label="{canManage ? 'Gérer' : 'Voir'} les photos de {cat.name ?? 'ce chat'}"
		>
			{#if primaryMedia}
				<LoadingImage
					src={publicMediaUrl(primaryMedia.file.storageKey)}
					alt={catAltText(cat)}
					wrapperClass="absolute inset-0"
					class="h-full w-full object-cover transition-transform duration-300 pointer-fine:group-hover:scale-105"
					style={primaryStyle}
				/>
			{:else}
				<span class="flex h-full items-center justify-center text-muted-foreground">
					<Icon name="cat" class="size-10 opacity-40" />
				</span>
			{/if}

			<!-- Souris : voile sombre + appareil photo au survol (ou au focus clavier) -->
			<span
				class="absolute inset-0 hidden items-center justify-center bg-black/40 text-white opacity-0 transition-opacity pointer-fine:flex pointer-fine:group-hover:opacity-100 pointer-fine:group-focus-visible:opacity-100"
			>
				<Camera class="size-7" />
			</span>

			<!-- Tactile : pas de survol, donc une petite pastille toujours visible -->
			<span
				class="absolute bottom-2 left-2 flex size-7 items-center justify-center rounded-full bg-black/60 text-white pointer-fine:hidden"
			>
				<Camera class="size-4" />
			</span>
		</button>
	{/snippet}
	{#snippet titleExtra()}
		<span class="inline-flex items-center" title={sexIcon.label}>
			<Icon name={sexIcon.icon} class="size-6 {sexIcon.color}" />
			<span class="sr-only">{sexIcon.label}</span>
		</span>
		<Badge class="bg-blue-100 text-blue-700">{getAgeBadge(cat.birthDate)}</Badge>
	{/snippet}
	{#snippet badges()}
		<Badge variant="outline">{statusLabel[cat.status] ?? cat.status}</Badge>
		<!-- Un chat libre n'est jamais sur le site : pas de badge Visible / Masqué -->
		{#if cat.status !== 'FREE' && cat.isVisible}
			<Badge class="bg-green-100 text-green-700">Visible</Badge>
		{:else if cat.status !== 'FREE'}
			<Badge class="bg-red-100 text-red-700">Masqué</Badge>
		{/if}
		{#if cat.reservedAt && !isAdopted}
			<Badge class="bg-primary/10 text-primary-text">Réservé{e}</Badge>
		{/if}
		<!-- L'état de l'adoption : essai (et sa fin), ou définitive -->
		{#if isAdopted && adoption}
			<!-- Sur une ligne : « Essai · fin 15/03/2027 · dans 112 j » -->
			{#if adoption.status === 'TRIAL' && trial}
				<Badge class={trial.isDue ? 'bg-red-100 text-red-700' : ADOPTION_STATUS.TRIAL.color}>
					{trial.isDue ? 'À finaliser' : 'Essai'} · fin {formatDateNum(adoption.trialEndsAt)}
					{#if !trial.isDue}· dans {trial.daysLeft} j{/if}
				</Badge>
			{:else if adoption.status === 'FINAL'}
				<Badge class={ADOPTION_STATUS.FINAL.color}>
					{ADOPTION_STATUS.FINAL.label} · depuis le {formatDateNum(adoption.finalizedAt)}
				</Badge>
			{/if}
		{/if}
	{/snippet}
	{#snippet meta()}
		<PanelMetaItem icon={Hash}>{cat.catNumber ?? 'Sans numéro'}</PanelMetaItem>
		<PanelMetaItem icon={CalendarDays}>Arrivé{e} le {formatDateNum(cat.createdAt)}</PanelMetaItem>
		{#if cat.reservedAt && !isAdopted}
			<PanelMetaItem icon={BookmarkCheck}>
				Réservé{e} le {formatDateNum(cat.reservedAt)}{cat.reservedBy
					? ` par ${cat.reservedBy.profil.firstName}`
					: ''}
			</PanelMetaItem>
		{/if}
		<!-- (Qui le suit : la carte Bénévole, juste dessous) -->
		{#if isAdopted && adoption}
			<PanelMetaItem icon={Heart}>
				Adopté{e} le {formatDateNum(adoption.adoptedAt)} par {adoption.profil.firstName}
				{adoption.profil.lastName.charAt(0)}.
			</PanelMetaItem>
		{:else if cat.status === 'ADOPTED' && cat.adoptedAt}
			<!-- Repris des anciens tableaux : la date notée, en attendant que l'adoption soit enregistrée -->
			<PanelMetaItem icon={Heart}>Adopté{e} le {formatDateNum(cat.adoptedAt)}</PanelMetaItem>
		{/if}
	{/snippet}
	{#snippet primary()}
		{#if cat.status === 'FREE' && canManage}
			<!-- Chat libre : l'action du moment, le faire entrer dans le parcours de l'asso -->
			<FreeCatConvertDialog {cat} />
		{:else if canAdopt && !isAdopted}
			<CatReserveButton catId={cat.id} reserved={!!cat.reservedAt} />
			<Button onclick={onAdopt}>
				<HeartHandshake class="size-4" />
				Adopter
			</Button>
		{:else if canRecordAdoption}
			<Button variant="outline" onclick={onRecordAdoption}>
				<HeartHandshake class="size-4" />
				Enregistrer l’adoption
			</Button>
		{/if}
	{/snippet}
</PanelHeader>

<!-- Adopté : la carte Adoptant, juste sous l'en-tête -->
{#if isAdopted && adoption}
	<div class="px-6 pt-4 pb-2">
		<CatAdopterCard {cat} {adoption} {isAdmin} {canManage} />
	</div>
{/if}
