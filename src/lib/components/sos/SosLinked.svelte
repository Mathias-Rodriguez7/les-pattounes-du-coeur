<script lang="ts">
	import SectionCard from '#lib/components/cards/SectionCard.svelte';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { Badge } from '#lib/components/ui/badge/index.ts';
	import { Link2, Plus, Unlink } from '@lucide/svelte';
	import SearchSelect from '#lib/components/fields/SearchSelect.svelte';
	import { SOS_STATUS } from '#lib/constants/sos.ts';
	import { formatDistance } from '#lib/sos/display.ts';
	import { formatDateNum } from '#lib/utils/date.ts';
	import { choiceLabel, otherSosChoices } from './sosOptions.ts';
	import type { SosView } from '#lib/server/sos/queries.ts';
	import { enhance, type SubmitFunction } from '$app/forms';
	import { toast } from 'svelte-sonner';

	// Les SOS liés à celui-ci (le même endroit) : chacun garde son statut, le lien sert à
	// retrouver l'historique du lieu. Les SOS proches (moins de 200 m, ou la même adresse) pas
	// encore liés sont proposés.
	interface Props {
		sos: SosView;
		allSos: SosView[];
		/** Un clic sur un SOS lié : la page l'ouvre */
		onOpenSos: (sosId: string) => void;
	}

	let { sos, allSos, onOpenSos }: Props = $props();

	const canEdit = $derived(sos.canHandle);
	const linked = $derived(
		sos.groupId
			? allSos.filter((other) => other.id !== sos.id && other.groupId === sos.groupId)
			: []
	);
	const notLinked = $derived(
		otherSosChoices(sos, allSos, (other) => !sos.groupId || other.groupId !== sos.groupId)
	);
	// Les proches pas encore liés : 3 au plus
	const nearby = $derived(notLinked.filter((choice) => choice.distance !== null).slice(0, 3));
	const options = $derived(
		notLinked.map((choice) => ({ value: choice.sos.id, label: choiceLabel(choice) }))
	);

	let picking = $state(false);
	let otherId = $state('');
	// Un autre SOS ouvert : on referme le choix
	$effect(() => {
		if (sos.id) {
			picking = false;
			otherId = '';
		}
	});

	const withToast: SubmitFunction = () => {
		return async ({ result, update }) => {
			if (result.type === 'success') {
				toast.success(result.data?.message as string);
				picking = false;
				otherId = '';
				await update({ reset: false });
			} else if (result.type === 'failure') {
				toast.error((result.data?.error as string) ?? 'Erreur');
			}
		};
	};
</script>

{#if linked.length > 0 || nearby.length > 0 || canEdit}
	<SectionCard
		icon="link"
		title={linked.length > 0 ? `SOS liés (${linked.length})` : 'SOS liés'}
		color="blue"
	>
		{#snippet action()}
			{#if canEdit && !picking}
				<Button variant="ghost" size="sm" class="text-xs" onclick={() => (picking = true)}>
					<Plus class="size-3.5" /> Lier un SOS
				</Button>
			{/if}
		{/snippet}

		{#if linked.length > 0}
			<ul class="grid gap-2">
				{#each linked as other (other.id)}
					<!-- Sur téléphone : le titre en entier sur sa ligne, le statut et le bouton dessous -->
					<li class="flex flex-wrap items-center gap-x-2 gap-y-1">
						<button
							type="button"
							class="min-w-0 basis-full text-left break-words text-blue-600 underline sm:flex-1 sm:basis-0"
							onclick={() => onOpenSos(other.id)}
						>
							{other.displayTitle}
							<span class="text-xs text-muted-foreground no-underline">
								· {formatDateNum(new Date(other.reportedAt))}
							</span>
						</button>
						<Badge class={SOS_STATUS[other.status].color}>
							{SOS_STATUS[other.status].label}{other.cats.length > 0
								? ` · ${other.cats.length} chat${other.cats.length > 1 ? 's' : ''}`
								: ''}
						</Badge>
						{#if canEdit}
							<form method="POST" action="?/unlinkSos" use:enhance={withToast}>
								<input type="hidden" name="sosId" value={sos.id} />
								<input type="hidden" name="otherId" value={other.id} />
								<Button
									type="submit"
									variant="ghost"
									size="icon"
									class="size-7 text-muted-foreground"
									aria-label="Délier ce SOS"
									title="Délier"
								>
									<Unlink class="size-3.5" />
								</Button>
							</form>
						{/if}
					</li>
				{/each}
			</ul>
		{:else if nearby.length === 0 && !picking}
			<p class="text-xs text-muted-foreground">
				Aucun SOS lié. Liez les SOS du même endroit pour retrouver l’historique du lieu.
			</p>
		{/if}

		<!-- Les SOS proches, pas encore liés -->
		{#if nearby.length > 0}
			<div class="grid gap-2 {linked.length > 0 ? 'mt-3 border-t border-border pt-3' : ''}">
				<p class="text-xs text-muted-foreground">
					{nearby.length > 1 ? 'Des SOS proches existent' : 'Un SOS proche existe'} :
				</p>
				{#each nearby as choice (choice.sos.id)}
					<div class="flex flex-wrap items-center gap-x-2 gap-y-1">
						<button
							type="button"
							class="min-w-0 basis-full text-left break-words sm:flex-1 sm:basis-0"
							onclick={() => onOpenSos(choice.sos.id)}
						>
							{choice.sos.displayTitle}
							<span class="text-xs text-muted-foreground">
								· {formatDateNum(new Date(choice.sos.reportedAt))} ·
								{choice.distance === 0
									? 'même adresse'
									: `à ${formatDistance(choice.distance ?? 0)}`}
							</span>
						</button>
						<Badge class={SOS_STATUS[choice.sos.status].color}>
							{SOS_STATUS[choice.sos.status].label}
						</Badge>
						{#if canEdit}
							<form method="POST" action="?/linkSos" use:enhance={withToast}>
								<input type="hidden" name="sosId" value={sos.id} />
								<input type="hidden" name="otherId" value={choice.sos.id} />
								<Button type="submit" variant="outline" size="sm" class="h-7 text-xs">
									<Link2 class="size-3.5" /> Lier
								</Button>
							</form>
						{/if}
					</div>
				{/each}
			</div>
		{/if}

		<!-- « Lier un SOS » : n'importe quel SOS, avec recherche -->
		{#if picking}
			<form
				method="POST"
				action="?/linkSos"
				use:enhance={withToast}
				class="mt-3 flex flex-wrap items-end gap-2 border-t border-border pt-3"
			>
				<input type="hidden" name="sosId" value={sos.id} />
				<SearchSelect
					id="sos-link-other"
					name="otherId"
					label="SOS à lier"
					{options}
					bind:value={otherId}
					placeholder="Choisir un SOS…"
					searchPlaceholder="Chercher une adresse, un titre…"
					empty="Aucun SOS trouvé"
					class="min-w-0 flex-1"
				/>
				<Button type="button" variant="ghost" size="sm" onclick={() => (picking = false)}>
					Annuler
				</Button>
				<Button type="submit" size="sm" disabled={!otherId}>Lier</Button>
			</form>
		{/if}
	</SectionCard>
{/if}
