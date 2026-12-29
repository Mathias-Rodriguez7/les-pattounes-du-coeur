<script lang="ts">
	import { enhance } from '$app/forms';
	import type { SubmitFunction } from '$app/forms';
	import { toast } from 'svelte-sonner';
	import { LoaderCircle, TriangleAlert } from '@lucide/svelte';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Button, buttonVariants } from '#lib/components/ui/button/index.js';
	import { Separator } from '#lib/components/ui/separator/index.js';
	import DatePicker from '../fields/DatePicker.svelte';
	import PlacementCreateForm from './PlacementCreateForm.svelte';
	import CheckboxField from '../fields/CheckboxField.svelte';
	import { PLACEMENT_YEARS_AHEAD, yearsAhead } from '#lib/utils/dateLimits.ts';
	import type { CatFull, CatPlacement } from '#lib/types/cat.ts';
	import type { HostFull } from '#lib/types/host.ts';

	// Les boutons qui font avancer un placement, selon son étape (admins seulement) :
	//   Proposé      → Accepter · Refuser
	//   En transfert → Arrivé (date) · Annuler
	//   En place     → Mettre en pause (classique, avec un relais facultatif) · Terminer
	//   En pause     → Reprendre · Terminer (+ Proposer un relais, s'il n'y en a pas en cours)
	// Le relais d'une pause se propose comme un placement : même tableau de choix des FA
	interface Props {
		placement: CatPlacement;
		/** Le chat : le tableau de choix des FA (relais) affiche son résumé */
		cat: CatFull;
		/** En pause : un relais est déjà proposé, en transfert ou en place */
		hasOpenRelay: boolean;
		/** Le nom du chat, pour les fenêtres */
		catLabel: string;
		/** Les autres propositions et transferts du chat, fermés à son arrivée */
		otherOpenCount: number;
		/** Toutes les FA : le choix des FA relais pendant une pause */
		hosts: HostFull[];
	}

	let { placement, cat, hasOpenRelay, catLabel, otherOpenCount, hosts }: Props = $props();

	const uid = $props.id();
	// La FA en pause ne peut pas être son propre relais
	const relayHosts = $derived(hosts.filter((h) => h.id !== placement.hostId));
	// Le tableau de choix des FA relais (ouvert après la pause, ou depuis la carte en pause)
	let relayOpen = $state(false);
	const hostName = $derived(placement.host.profil.firstName);

	// Le même style que les boutons Appeler / Écrire de la carte
	// Pas de min-w-0 : un bouton ne devient jamais plus étroit que son texte (« Mettre en pause ») ;
	// s'il n'y a pas la place, le second passe à la ligne (flex-wrap) et prend toute la largeur
	const stepClass = buttonVariants({
		variant: 'outline',
		size: 'sm',
		class: 'flex-1 rounded-2xl whitespace-nowrap'
	});
	const mainClass = buttonVariants({
		size: 'sm',
		class: 'flex-1 rounded-2xl whitespace-nowrap'
	});

	// Une seule action à la fois pour ce placement
	let busy = $state<string | null>(null);

	/** Le retour du serveur : un toast, la page rechargée, la fenêtre fermée */
	function submitter(key: string, onDone?: () => void): SubmitFunction {
		return () => {
			busy = key;
			return async ({ result, update }) => {
				busy = null;
				if (result.type === 'success') {
					toast.success((result.data?.message as string) ?? 'Placement mis à jour');
					onDone?.();
					await update();
				} else if (result.type === 'failure') {
					toast.error((result.data?.error as string) ?? 'Erreur, réessayez');
					await update({ reset: false });
				} else {
					toast.error('Une erreur est survenue. Réessayez.');
				}
			};
		};
	}

	// ===== « Le chat est arrivé » =====
	let arriveOpen = $state(false);
	let arrivedAt = $state<Date>(new Date());
	$effect(() => {
		if (arriveOpen) arrivedAt = new Date();
	});

	// ===== « Mettre en pause » =====
	let pauseOpen = $state(false);
	let pauseStart = $state<Date>(new Date());
	let pauseEnd = $state<Date | undefined>();
	// Coché : après la pause, le tableau de choix des FA relais s'ouvre
	let withRelay = $state(true);
	$effect(() => {
		if (pauseOpen) {
			pauseStart = new Date();
			pauseEnd = undefined;
			withRelay = true;
		}
	});
	// Le retour vient après le début : un début déplacé après le retour efface le retour
	$effect(() => {
		if (pauseEnd && pauseEnd < pauseStart) pauseEnd = undefined;
	});

	// ===== « Terminer » : une confirmation =====
	let endOpen = $state(false);

	const placementMax = yearsAhead(PLACEMENT_YEARS_AHEAD);
</script>

<!-- Un petit formulaire par bouton : seul l'id du placement voyage -->
{#snippet stepForm(action: string, label: string, cls: string)}
	<form method="POST" action="?/{action}" use:enhance={submitter(action)} class="contents">
		<input type="hidden" name="placementId" value={placement.id} />
		<button type="submit" class={cls} disabled={busy !== null}>
			{#if busy === action}<LoaderCircle class="size-4 animate-spin" />{/if}
			{label}
		</button>
	</form>
{/snippet}

<div class="flex flex-wrap gap-1.5">
	{#if placement.status === 'PROPOSED'}
		{@render stepForm('acceptPlacement', 'Accepter', mainClass)}
		{@render stepForm('refusePlacement', 'Refuser', stepClass)}
	{:else if placement.status === 'TRANSFER'}
		<button type="button" class={mainClass} onclick={() => (arriveOpen = true)}>Arrivé</button>
		{@render stepForm('cancelTransfer', 'Annuler', stepClass)}
	{:else if placement.status === 'ACTIVE'}
		{#if placement.type === 'LONG'}
			<button type="button" class={stepClass} onclick={() => (pauseOpen = true)}>
				Mettre en pause
			</button>
		{/if}
		<button type="button" class={stepClass} onclick={() => (endOpen = true)}>Terminer</button>
	{:else if placement.status === 'PAUSED'}
		{@render stepForm('resumePlacement', 'Reprendre', mainClass)}
		<button type="button" class={stepClass} onclick={() => (endOpen = true)}>Terminer</button>
	{/if}
</div>
{#if placement.status === 'PAUSED' && !hasOpenRelay}
	<button type="button" class="{stepClass} mt-1.5 w-full" onclick={() => (relayOpen = true)}>
		Proposer un relais
	</button>
{/if}

<!-- Le relais : le même tableau que « Ajouter un placement », type relais imposé -->
<PlacementCreateForm
	catId={cat.id}
	{cat}
	hosts={relayHosts}
	bind:open={relayOpen}
	relay={{ placementId: placement.id, hostName }}
/>

<!-- ===================== Le chat est arrivé ===================== -->
<Dialog.Root bind:open={arriveOpen}>
	<Dialog.Content size="sm">
		<Dialog.Header>
			<Dialog.Title>{catLabel} est arrivé chez {hostName}</Dialog.Title>
			<Dialog.Description>
				Le placement devient valide à cette date : c’est le début du placement.
			</Dialog.Description>
		</Dialog.Header>
		<form
			method="POST"
			action="?/arrivePlacement"
			use:enhance={submitter('arrivePlacement', () => (arriveOpen = false))}
			class="space-y-4"
		>
			<input type="hidden" name="placementId" value={placement.id} />
			<DatePicker
				name="date"
				label="Date d’arrivée"
				value={arrivedAt}
				onSelect={(date) => (arrivedAt = date)}
				maxValue={placementMax}
				required
			/>
			{#if otherOpenCount > 0}
				<p
					class="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900"
				>
					<TriangleAlert class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
					<span>
						{otherOpenCount === 1
							? 'L’autre proposition en cours pour ce chat sera close.'
							: `Les ${otherOpenCount} autres propositions en cours pour ce chat seront closes.`}
					</span>
				</p>
			{/if}
			<Separator />
			<Dialog.Footer>
				<Button type="button" variant="outline" onclick={() => (arriveOpen = false)}>
					Annuler
				</Button>
				<Button type="submit" disabled={busy !== null}>
					{#if busy === 'arrivePlacement'}<LoaderCircle class="size-4 animate-spin" />{/if}
					Valider le placement
				</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>

<!-- ===================== Mettre en pause ===================== -->
<Dialog.Root bind:open={pauseOpen}>
	<Dialog.Content size="md">
		<Dialog.Header>
			<Dialog.Title>Mettre en pause le placement chez {hostName}</Dialog.Title>
			<Dialog.Description>
				La FA s’absente : {catLabel} reste son chat et reviendra chez elle.
			</Dialog.Description>
		</Dialog.Header>
		<form
			method="POST"
			action="?/pausePlacement"
			use:enhance={submitter('pausePlacement', () => {
				pauseOpen = false;
				// Puis le choix des FA relais, comme pour un placement
				if (withRelay) relayOpen = true;
			})}
			class="space-y-4"
		>
			<input type="hidden" name="placementId" value={placement.id} />
			<div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
				<DatePicker
					name="pauseStart"
					label="Début de la pause"
					value={pauseStart}
					onSelect={(date) => (pauseStart = date)}
					maxValue={placementMax}
					required
				/>
				<DatePicker
					name="pauseEnd"
					label="Retour prévu"
					value={pauseEnd}
					onSelect={(date) => (pauseEnd = date)}
					minValue={pauseStart}
					openOn={pauseStart}
					maxValue={placementMax}
				/>
			</div>

			<CheckboxField
				id="{uid}-relay"
				label="Proposer un relais pendant la pause"
				description="Ensuite, choisissez les FA relais comme pour un placement. Le relais commence à l’arrivée du chat et se termine tout seul au retour prévu."
				checked={withRelay}
				onChange={(checked) => (withRelay = checked)}
			/>

			<Separator />
			<Dialog.Footer>
				<Button type="button" variant="outline" onclick={() => (pauseOpen = false)}>Annuler</Button>
				<Button type="submit" disabled={busy !== null}>
					{#if busy === 'pausePlacement'}<LoaderCircle class="size-4 animate-spin" />{/if}
					{withRelay ? 'Mettre en pause et choisir le relais' : 'Mettre en pause'}
				</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>

<!-- ===================== Terminer ===================== -->
<Dialog.Root bind:open={endOpen}>
	<Dialog.Content size="sm">
		<Dialog.Header>
			<Dialog.Title>Terminer le placement chez {hostName} ?</Dialog.Title>
			<Dialog.Description>
				{catLabel} quitte cette famille aujourd’hui. Le placement passe dans l’historique.
			</Dialog.Description>
		</Dialog.Header>
		<form
			method="POST"
			action="?/endPlacement"
			use:enhance={submitter('endPlacement', () => (endOpen = false))}
		>
			<input type="hidden" name="placementId" value={placement.id} />
			<Dialog.Footer>
				<Button type="button" variant="outline" onclick={() => (endOpen = false)}>Annuler</Button>
				<Button type="submit" variant="destructive" disabled={busy !== null}>
					{#if busy === 'endPlacement'}<LoaderCircle class="size-4 animate-spin" />{/if}
					Terminer
				</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>
