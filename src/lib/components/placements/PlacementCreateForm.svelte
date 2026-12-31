<script lang="ts">
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Button, buttonVariants } from '#lib/components/ui/button/index.js';
	import SectionCard from '../cards/SectionCard.svelte';
	import { Plus, LoaderCircle } from '@lucide/svelte';
	import type { PlacementFull } from '#lib/types/placement.ts';
	import type { CatFull } from '#lib/types/cat.ts';
	import type { HostFull } from '#lib/types/host.ts';
	import { CAT_OUTDOOR_NEED, CAT_SECTION_CONFIG } from '#lib/constants/cat.ts';
	import { getAgeBadge } from '#lib/utils/age.ts';
	import Icon from '#lib/components/Icon.svelte';
	import { getLabel, getSexIcon, vaccinateLabel } from '#lib/utils/catHelpers.ts';
	import BooleanIcon from '#lib/components/icons/BooleanIcon.svelte';
	import HostDataTable from '../hosts/HostDataTable.svelte';
	import { toast } from 'svelte-sonner';
	import { enhance, type SubmitFunction } from '$app/forms';
	import ChoiceChips from '../fields/ChoiceChips.svelte';
	import { PLACEMENT_TYPE_OPTIONS } from '#lib/constants/placement.ts';
	import type { PlacementType } from '@prisma/client';

	interface Props {
		catId: string;
		cat: CatFull;
		placement?: PlacementFull | null;
		hosts: HostFull[];
		onSuccess?: () => void;
		/** Ouverte de l'extérieur (le relais d'une pause) : pas de bouton « Ajouter » */
		open?: boolean;
		/**
		 * Proposer un RELAIS pendant la pause d'un placement classique : le type est imposé
		 * (relais) et les propositions sont liées au placement en pause
		 */
		relay?: { placementId: string; hostName: string } | null;
	}

	let {
		catId,
		cat,
		placement = null,
		hosts,
		onSuccess,
		open = $bindable(false),
		relay = null
	}: Props = $props();

	let step = $state<'table' | 'confirm'>('table');
	let isSubmitting = $state(false);
	let selectedHostIds = $state<string[]>([]);
	// Classique ou relais : choisi dès la proposition (classique par défaut)
	let type = $state<PlacementType>('LONG');

	const activeSicknesses = $derived((cat.sicknesses ?? []).filter((s) => s.status === 'ACTIVE'));
	const treatedSicknesses = $derived((cat.sicknesses ?? []).filter((s) => s.status === 'TREATED'));
	const selectedHosts = $derived(hosts.filter((h) => selectedHostIds.includes(h.id)));
	const count = $derived(selectedHostIds.length);

	// À chaque fermeture (Échap, croix, clic à côté, succès) : retour à l'état initial
	$effect(() => {
		if (!open) {
			step = 'table';
			type = relay ? 'SHORT' : 'LONG';
			selectedHostIds = placement?.hostId ? [placement.hostId] : [];
		}
	});

	function handleSelectionChange(hostIds: string[]) {
		selectedHostIds = hostIds;
	}

	const handleEnhance: SubmitFunction = ({ cancel }) => {
		if (selectedHostIds.length === 0) {
			toast.error('Choisissez au moins une famille d’accueil');
			cancel(); // ANNULE réellement l'envoi
			return;
		}

		isSubmitting = true;

		return async ({ result, update }) => {
			if (result.type === 'success') {
				toast.success((result.data?.message as string) ?? 'Chat proposé');
				open = false;
				await update();
				onSuccess?.();
			} else if (result.type === 'failure') {
				toast.error((result.data?.error as string) ?? 'Erreur lors de la création du placement');
				await update({ reset: false });
			} else if (result.type === 'error') {
				toast.error('Une erreur est survenue. Réessayez.');
			}

			isSubmitting = false;
		};
	};
	const sexIcon = $derived(getSexIcon(cat.sex));
</script>

<Dialog.Root bind:open>
	<!-- Le déclencheur est HORS du {#if} : il reste affiché pendant la confirmation -->
	<!-- buttonVariants : le Trigger EST le bouton (avant : un bouton dans un bouton) -->
	<!-- Un relais s'ouvre depuis la fenêtre « Mettre en pause » : pas de bouton ici -->
	{#if !relay}
		<Dialog.Trigger
			class={buttonVariants({ variant: 'outline', size: 'sm', class: 'rounded-2xl' })}
		>
			<Plus class="h-4 w-4" />
			<!-- Selon la largeur de SA section (fiche chat) : « Ajouter » quand elle est étroite,
		     pour que le bouton reste à côté du titre -->
			<span class="hidden @lg:inline">Ajouter un placement</span>
			<span class="@lg:hidden">Ajouter</span>
		</Dialog.Trigger>
	{/if}

	{#if step === 'table'}
		<!-- ===================== ÉTAPE 1 : choisir les FA ===================== -->
		<Dialog.Content size="xxl" class="max-h-[90dvh] overflow-y-auto">
			<Dialog.Header>
				<Dialog.Title>
					{relay
						? `Proposer un relais pour ${cat.name ?? 'ce chat'} pendant la pause de ${relay.hostName}`
						: `Proposer ${cat.name ?? 'ce chat'} à des familles d’accueil`}
				</Dialog.Title>
				<Dialog.Description>
					Vérifiez le profil du chat, puis sélectionnez une ou plusieurs familles{relay
						? ' pour le relais'
						: ''}.
				</Dialog.Description>
			</Dialog.Header>

			<!-- Résumé du chat : PC 1 + 1 + 2 + 2 (comme avant) | Tablette 2 | Mobile 1 -->
			<section class="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-6">
				<SectionCard
					icon={CAT_SECTION_CONFIG.profile.icon}
					title={CAT_SECTION_CONFIG.profile.label}
					color={CAT_SECTION_CONFIG.profile.color}
					class="md:col-span-1"
				>
					<div class="ml-6 grid grid-cols-2 gap-2 text-sm">
						<p class="mb-1 text-muted-foreground">Nom</p>
						<p class="font-medium">{cat.name ?? '—'}</p>
						<p class="mb-1 text-muted-foreground">Sexe</p>
						<p class="flex items-center gap-1.5 font-medium">
							<Icon name={sexIcon.icon} class="h-4 w-4 {sexIcon.color}" />
							{sexIcon.label}
						</p>

						<p class="mb-1 text-muted-foreground">Âge</p>
						<p class="font-medium">{getAgeBadge(cat.birthDate)}</p>
					</div>
				</SectionCard>

				<SectionCard
					icon={CAT_SECTION_CONFIG.compatibility.icon}
					title={CAT_SECTION_CONFIG.compatibility.label}
					color={CAT_SECTION_CONFIG.compatibility.color}
					class="md:col-span-1"
				>
					<div class="ml-6 grid grid-cols-2 gap-2 text-sm">
						<span class="text-muted-foreground">Chien</span>
						<div class="flex justify-start"><BooleanIcon value={cat.isOkDog} /></div>
						<span class="text-muted-foreground">Chat</span>
						<div class="flex justify-start"><BooleanIcon value={cat.isOkCat} /></div>
						<span class="text-muted-foreground">Enfant</span>
						<div class="flex justify-start"><BooleanIcon value={cat.isOkChild} /></div>
						<span class="text-muted-foreground">Extérieur</span>
						<div class="flex justify-start">
							{#if cat.outdoorNeed}
								{CAT_OUTDOOR_NEED[cat.outdoorNeed].label}
							{:else}
								<BooleanIcon value={null} />
							{/if}
						</div>
					</div>
				</SectionCard>

				<SectionCard
					icon={CAT_SECTION_CONFIG.health.icon}
					title={CAT_SECTION_CONFIG.health.label}
					color={CAT_SECTION_CONFIG.health.color}
					class="sm:col-span-2 md:col-span-2"
				>
					<div class="ml-6 grid grid-cols-1 gap-2 sm:grid-cols-2">
						<div class="grid grid-cols-2 gap-2 text-sm">
							<span class="text-muted-foreground">Vaccin</span>
							<span>{getLabel(vaccinateLabel, cat.vaccinate)}</span>
							<span class="text-muted-foreground">Test FIV/FeLV fait</span>
							<div class="flex justify-start"><BooleanIcon value={cat.isFivTest ?? false} /></div>
							<span class="text-muted-foreground">Vermifugé·e</span>
							<div class="flex justify-start">
								<BooleanIcon value={cat.isDeworming ?? false} />
							</div>
						</div>
						<div class="grid grid-cols-2 gap-2 text-sm">
							<span class="text-muted-foreground">Stérilisé·e</span>
							<div class="flex justify-start">
								<BooleanIcon
									value={(cat.isSterilize ?? false) || (cat.isAlreadySterilized ?? false)}
								/>
							</div>
							<span class="text-muted-foreground">Identifié·e</span>
							<div class="flex justify-start"><BooleanIcon value={cat.isIdentify ?? false} /></div>
							<span class="text-muted-foreground">Puce</span>
							<span class="break-all">{cat.chipId ?? '—'}</span>
						</div>
					</div>
				</SectionCard>

				<SectionCard
					icon={CAT_SECTION_CONFIG.sicknesses.icon}
					title={CAT_SECTION_CONFIG.sicknesses.label}
					color={CAT_SECTION_CONFIG.sicknesses.color}
					class="sm:col-span-2 md:col-span-2"
				>
					<div class="ml-6 space-y-3 text-sm">
						{#if activeSicknesses.length > 0}
							<div>
								<p class="mb-1 text-muted-foreground">Maladies actives</p>
								<div class="flex flex-wrap gap-x-3 gap-y-1">
									{#each activeSicknesses as sickness (sickness.id)}
										<span class="font-medium">{sickness.name}</span>
									{/each}
								</div>
							</div>
						{:else}
							<p class="rounded border border-dashed p-3 text-muted-foreground">
								Aucune maladie active.
							</p>
						{/if}

						{#if treatedSicknesses.length > 0}
							<div>
								<p class="mb-1 text-muted-foreground">Maladies en traitement</p>
								<div class="flex flex-wrap gap-x-3 gap-y-1">
									{#each treatedSicknesses as sickness (sickness.id)}
										<span class="font-medium">{sickness.name}</span>
									{/each}
								</div>
							</div>
						{:else}
							<p class="rounded border border-dashed p-3 text-muted-foreground">
								Aucune maladie en traitement.
							</p>
						{/if}
					</div>
				</SectionCard>
			</section>

			<!-- Choix des FA -->
			<section class="min-w-0 space-y-2">
				<h3 class="text-sm font-semibold">Choisir une ou plusieurs familles d’accueil</h3>
				<!-- Le tableau défile horizontalement s'il est trop large, sans élargir la fenêtre -->
				<div class="overflow-x-auto">
					<HostDataTable {hosts} {selectedHostIds} onSelectionChange={handleSelectionChange} />
				</div>
			</section>

			<Dialog.Footer>
				<Button class="w-full sm:w-auto" disabled={count === 0} onclick={() => (step = 'confirm')}
					>Proposer à {count} FA</Button
				>
			</Dialog.Footer>
		</Dialog.Content>
	{:else}
		<!-- ===================== ÉTAPE 2 : confirmer ===================== -->
		<Dialog.Content size="md">
			<Dialog.Header>
				<Dialog.Title>Confirmer la proposition{relay ? ' de relais' : ''}</Dialog.Title>
				<Dialog.Description>
					{cat.name ?? 'Ce chat'} sera proposé{count > 1 ? ' à ces familles' : ' à cette famille'}.
					{relay
						? 'Le relais commencera quand le chat sera arrivé chez l’une d’elles, et se terminera au retour prévu.'
						: 'Le placement sera validé quand le chat sera arrivé chez l’une d’elles.'}
				</Dialog.Description>
			</Dialog.Header>

			<form method="POST" action="?/proposePlacement" use:enhance={handleEnhance} class="space-y-4">
				<input type="hidden" name="catId" value={catId} />
				{#each selectedHostIds as hostId (hostId)}
					<input type="hidden" name="hostIds" value={hostId} />
				{/each}

				{#if relay}
					<!-- Le relais d'une pause : type imposé, lié au placement en pause -->
					<input type="hidden" name="type" value="SHORT" />
					<input type="hidden" name="replacesId" value={relay.placementId} />
				{:else}
					<ChoiceChips
						id="placement-type-{catId}"
						name="type"
						label="Type de placement"
						options={PLACEMENT_TYPE_OPTIONS as { value: PlacementType; label: string }[]}
						bind:value={type}
						variant="segmented"
						required
					/>
				{/if}

				<div class="space-y-2 text-sm">
					<p class="font-medium">
						{count} famille{count > 1 ? 's' : ''} d’accueil sélectionnée{count > 1 ? 's' : ''} :
					</p>
					<ul class="list-inside list-disc">
						{#each selectedHosts as host (host.id)}
							<li>{host.profil.firstName} {host.profil.lastName}</li>
						{/each}
					</ul>
				</div>

				<Dialog.Footer>
					<Button
						type="button"
						variant="outline"
						onclick={() => (step = 'table')}
						disabled={isSubmitting}
					>
						Retour
					</Button>
					<Button type="submit" disabled={isSubmitting}>
						{#if isSubmitting}
							<LoaderCircle class="h-4 w-4 animate-spin" />
						{/if}
						Confirmer la proposition
					</Button>
				</Dialog.Footer>
			</form>
		</Dialog.Content>
	{/if}
</Dialog.Root>
