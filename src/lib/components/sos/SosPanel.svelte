<script lang="ts">
	import { catDisplayName } from '#lib/utils/catHelpers.ts';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Badge } from '#lib/components/ui/badge/index.ts';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { Separator } from '#lib/components/ui/separator/index.js';
	import SectionCard from '#lib/components/cards/SectionCard.svelte';
	import EntityLink from '#lib/components/links/EntityLink.svelte';
	import SosEditForm from './SosEditForm.svelte';
	import SosAssignDialog from './SosAssignDialog.svelte';
	import SosDismissDialog from './SosDismissDialog.svelte';
	import SosValidation from './SosValidation.svelte';
	import SosReporters from './SosReporters.svelte';
	import SosLinked from './SosLinked.svelte';
	import SosTriage from './SosTriage.svelte';
	import SosSteps from './SosSteps.svelte';
	import PeopleChips from '#lib/components/people/PeopleChips.svelte';
	import {
		CalendarDays,
		Cat,
		CircleQuestionMark,
		Hand,
		MapPin,
		Megaphone,
		Plus,
		RotateCcw,
		Siren,
		UserRoundX
	} from '@lucide/svelte';
	import PanelHeader from '#lib/components/panels/PanelHeader.svelte';
	import PanelMetaItem from '#lib/components/panels/PanelMetaItem.svelte';
	import { SOS_CATEGORY, SOS_DISMISS_REASON, SOS_SOURCE, SOS_STATUS } from '#lib/constants/sos.ts';
	import { formatDateNum } from '#lib/utils/date.ts';
	import { districtLabel } from '#lib/utils/districts.ts';
	import { formatAddress, formatCoordinates, mapsAddressUrl, mapsUrl } from '#lib/utils/geo.ts';
	import type { SosView } from '#lib/server/sos/queries.ts';
	import { enhance, type SubmitFunction } from '$app/forms';
	import { toast } from 'svelte-sonner';

	// Le panneau d'un SOS, comme la fiche d'un chat ou d'une FA :
	// - en lecture : qui signale, le lieu, le signalement (catégorie, situation), les chats ;
	// - le crayon (bénévole qui le traite, ou admin) remplace ces cartes par le formulaire.
	interface Props {
		sos: SosView | null;
		isAdmin: boolean;
		/** Pour « Confier à » (admin) */
		volunteers: { id: string; name: string }[];
		/** Tous les SOS de la page : les SOS liés, les SOS proches, « C'est le même SOS » */
		allSos: SosView[];
		/** « Créer un chat » : la page ouvre le formulaire « Nouveau chat » lié à ce SOS */
		onCreateCat: (sos: SosView) => void;
		/** Ouvrir un autre SOS (un SOS lié, ou celui qui a reçu un doublon) */
		onOpenSos: (sosId: string) => void;
	}

	let { sos, isAdmin, volunteers, allSos, onCreateCat, onOpenSos }: Props = $props();

	let isEditing = $state(false);

	// Un autre SOS choisi : on revient en lecture
	$effect(() => {
		if (sos?.id) isEditing = false;
	});

	const place = $derived(sos ? formatAddress(sos) : null);
	const districtName = $derived(sos ? districtLabel(sos.district) : null);
	const point = $derived(
		sos?.latitude != null && sos?.longitude != null
			? { latitude: sos.latitude, longitude: sos.longitude }
			: null
	);
	// Créer ses chats : tant qu'il est en cours (clôturé : le rouvrir d'abord)
	const isOpen = $derived(sos?.status === 'IN_PROGRESS');
	// Modifier : aussi un SOS sans suite (le compléter avant de le rouvrir, au besoin)
	const canEdit = $derived(!!sos?.canHandle);
	// Rouvrir un SOS sans suite ou clôturé (un chat oublié) : le bouton principal de l'en-tête
	const canReopen = $derived(
		(sos?.status === 'DISMISSED' || sos?.status === 'CLOSED') && !!sos.canHandle
	);
	// Confier (admin) : pas un SOS sans suite, ni un SOS encore à valider (d'abord la validation)
	const canAssign = $derived(sos?.status !== 'DISMISSED' && sos?.status !== 'PENDING');

	const withToast: SubmitFunction = () => {
		return async ({ result, update }) => {
			if (result.type === 'success') {
				toast.success(result.data?.message as string);
				await update({ reset: false });
			} else if (result.type === 'failure') {
				toast.error((result.data?.error as string) ?? 'Erreur');
			}
		};
	};
</script>

{#if sos}
	<Card.Root class="@container flex h-full flex-col">
		<!-- ===== EN-TÊTE (l'en-tête commun des fiches) : statut, qui, quand, qui le traite ;
		     prendre en charge, confier, modifier ===== -->
		<PanelHeader
			title={sos.displayTitle}
			icon={Siren}
			iconClass="bg-red-100 text-red-700"
			onEdit={canEdit && !isEditing ? () => (isEditing = true) : undefined}
			editLabel="Modifier le SOS"
			hasActions={sos.canTake || canReopen || (isAdmin && canAssign && !isEditing)}
			actionsInline
		>
			{#snippet badges()}
				<Badge class={SOS_STATUS[sos.status].color}>{SOS_STATUS[sos.status].label}</Badge>
				<!-- Sans suite : le motif, à côté du statut -->
				{#if sos.status === 'DISMISSED' && sos.dismissReason}
					<Badge variant="outline">{SOS_DISMISS_REASON[sos.dismissReason]}</Badge>
				{/if}
				{#if sos.category}
					<Badge class={SOS_CATEGORY[sos.category].color}>
						{SOS_CATEGORY[sos.category].label}
					</Badge>
				{/if}
			{/snippet}
			{#snippet meta()}
				<PanelMetaItem icon={CalendarDays}>{formatDateNum(sos.reportedAt)}</PanelMetaItem>
				<PanelMetaItem icon={Megaphone}>{SOS_SOURCE[sos.source]}</PanelMetaItem>
				<!-- Qui le traite : la responsable et ses renforts (l'admin ajoute et retire les renforts) -->
				{#if sos.handledById}
					<span class="inline-flex flex-wrap items-center gap-1.5">
						Traité par
						<PeopleChips
							people={[
								{
									id: sos.handledById,
									name: sos.handledByName ?? '—',
									tag: sos.helpers.length > 0 ? 'responsable' : undefined,
									locked: true
								},
								...sos.helpers
							]}
							choices={volunteers.filter((v) => v.id !== sos.handledById)}
							idName="sosId"
							id={sos.id}
							addAction="?/addSosHelper"
							removeAction="?/removeSosHelper"
							addLabel="Ajouter une bénévole"
							canAdd={isAdmin && sos.status !== 'DISMISSED'}
							canRemove={() => isAdmin}
						/>
					</span>
				{:else if sos.handledByName}
					<!-- Son compte supprimé : le nom gardé dans le SOS -->
					<PanelMetaItem icon={Hand}>Traité par {sos.handledByName}</PanelMetaItem>
				{:else if sos.status === 'PENDING'}
					<PanelMetaItem icon={CircleQuestionMark}>En attente de validation</PanelMetaItem>
				{:else if sos.status !== 'DISMISSED'}
					<PanelMetaItem icon={UserRoundX} alert>Personne ne s’en occupe</PanelMetaItem>
				{/if}
			{/snippet}
			{#snippet actions()}
				{#if isAdmin && canAssign && !isEditing}
					<SosAssignDialog sosId={sos.id} currentId={sos.handledById} {volunteers} />
				{/if}
			{/snippet}
			{#snippet primary()}
				{#if canReopen}
					<form method="POST" action="?/reopenSos" use:enhance={withToast}>
						<input type="hidden" name="sosId" value={sos.id} />
						<Button type="submit"><RotateCcw class="size-4" /> Rouvrir le SOS</Button>
					</form>
				{/if}
				{#if sos.canTake}
					<form method="POST" action="?/takeSos" use:enhance={withToast}>
						<input type="hidden" name="sosId" value={sos.id} />
						<Button type="submit"><Hand class="size-4" /> Je le prends en charge</Button>
					</form>
				{/if}
			{/snippet}
		</PanelHeader>

		<Card.Content class="flex flex-col gap-6 text-sm">
			<Separator />

			<!-- ===== À VALIDER (admin) ===== -->
			{#if sos.canValidate && !isEditing}
				<SosValidation {sos} {allSos} onMerged={onOpenSos} />
			{/if}

			<!-- ===== LES ÉTAPES (pris en charge) : où en est le SOS, et le bouton de l'étape suivante ===== -->
			{#if !isEditing && (sos.status === 'IN_PROGRESS' || sos.status === 'CLOSED')}
				<SosSteps {sos} {onCreateCat} onEdit={() => (isEditing = true)} />
			{/if}

			{#if isEditing}
				<!-- ===== MODIFICATION : le formulaire remplace les cartes ===== -->
				<SosEditForm {sos} onDone={() => (isEditing = false)} />
			{:else}
				<!-- ===== LECTURE ===== -->
				<section class="grid grid-cols-1 gap-4 @lg:grid-cols-2">
					<SosReporters {sos} />

					<SectionCard icon="map" title="Le lieu" color="blue">
						<p>{place ?? 'Lieu non renseigné'}</p>
						{#if districtName}
							<p class="text-xs text-muted-foreground">Quartier {districtName}</p>
						{/if}
						{#if point}
							<p class="mt-1 font-mono text-xs text-muted-foreground">{formatCoordinates(point)}</p>
						{/if}
						{#if point || place}
							<!-- Un site externe (Google Maps) : pas une route de l'appli -->
							<!-- eslint-disable svelte/no-navigation-without-resolve -->
							<a
								href={point ? mapsUrl(point) : mapsAddressUrl(place ?? '')}
								target="_blank"
								rel="noopener noreferrer"
								class="mt-2 flex items-center gap-2 text-xs text-blue-600 underline"
							>
								<MapPin class="size-4" />
								{point ? 'Ouvrir la position GPS dans Maps' : 'Chercher l’adresse dans Maps'}
							</a>
							<!-- eslint-enable svelte/no-navigation-without-resolve -->
						{/if}
					</SectionCard>
				</section>

				<SectionCard icon="note" title="Le signalement" color="amber">
					<div class="grid gap-3">
						<div class="flex items-center gap-2">
							<span class="text-muted-foreground">Catégorie :</span>
							{#if sos.category}
								<Badge class={SOS_CATEGORY[sos.category].color}>
									{SOS_CATEGORY[sos.category].label}
								</Badge>
							{:else}
								<span class="text-muted-foreground italic">à choisir</span>
							{/if}
						</div>
						<!-- Danger immédiat, combien de chats, depuis quand, approchable -->
						<SosTriage {sos} />
						<p class="whitespace-pre-line">{sos.description ?? 'Pas de description.'}</p>
					</div>
				</SectionCard>

				<!-- Les SOS liés (le même endroit) et les SOS proches -->
				<SosLinked {sos} {allSos} {onOpenSos} />
			{/if}

			<!-- ===== SANS SUITE ===== -->
			{#if sos.status === 'DISMISSED'}
				<div class="grid gap-2 rounded-xl bg-muted p-4">
					<p class="font-medium">
						Classé sans suite{#if sos.closedAt}
							le {formatDateNum(sos.closedAt)}{/if} :
						{sos.dismissReason ? SOS_DISMISS_REASON[sos.dismissReason] : '—'}
					</p>
					{#if sos.dismissNote}<p class="whitespace-pre-line">{sos.dismissNote}</p>{/if}
					{#if sos.canHandle}
						<!-- Changer le motif ou la note, sans rouvrir le SOS -->
						<div>
							<SosDismissDialog
								sosId={sos.id}
								current={{ reason: sos.dismissReason, note: sos.dismissNote }}
							/>
						</div>
						<p class="text-xs text-muted-foreground">
							Rouvert, il repasse « En cours » s’il avait une bénévole, sinon « À valider ».
						</p>
					{/if}
				</div>
			{/if}

			<!-- ===== LES CHATS ===== -->
			{#if !isEditing}
				<SectionCard icon="cat" title="Chats pris en charge ({sos.cats.length})" color="orange">
					{#snippet action()}
						{#if sos.canHandle && isOpen}
							<Button size="sm" variant="outline" onclick={() => onCreateCat(sos)}>
								<Plus class="size-4" /> Créer un chat
							</Button>
						{/if}
					{/snippet}
					{#if sos.cats.length > 0}
						<ul class="grid gap-1">
							{#each sos.cats as cat (cat.id)}
								<li class="flex items-center gap-2">
									<Cat class="size-4 text-amber-600" />
									<!-- Un chat libre sans nom : « Chat libre », et son numéro L à côté -->
									<EntityLink kind="cat" id={cat.id}>{catDisplayName(cat)}</EntityLink>
									<span class="text-xs text-muted-foreground">{cat.catNumber}</span>
								</li>
							{/each}
						</ul>
					{:else}
						<p class="text-xs text-muted-foreground">
							{sos.status === 'PENDING'
								? 'Le SOS doit d’abord être validé.'
								: sos.status === 'NEW'
									? 'Prenez le SOS en charge pour créer ses chats.'
									: sos.status === 'IN_PROGRESS'
										? 'Aucun chat pour l’instant. Un chat déjà créé se rattache depuis sa fiche (carte « Signalement »).'
										: 'Aucun chat.'}
						</p>
					{/if}
				</SectionCard>
			{/if}
		</Card.Content>
	</Card.Root>
{:else}
	<Card.Root class="flex h-full min-h-60 items-center justify-center">
		<Card.Content class="text-center text-muted-foreground">
			<Siren class="mx-auto mb-2 size-8 opacity-50" />
			<p class="text-sm">Sélectionnez un SOS</p>
		</Card.Content>
	</Card.Root>
{/if}
