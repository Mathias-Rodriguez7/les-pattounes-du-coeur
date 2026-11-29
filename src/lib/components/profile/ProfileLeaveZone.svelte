<script lang="ts">
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import PasswordField from '#lib/components/fields/PasswordField.svelte';
	import { Separator } from '#lib/components/ui/separator/index.js';
	import {
		Cat,
		ClipboardList,
		Clock,
		DoorOpen,
		HouseHeart,
		LoaderCircle,
		Lock,
		Siren,
		UserX
	} from '@lucide/svelte';
	import { enhance, type SubmitFunction } from '$app/forms';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { toast } from 'svelte-sonner';
	import { formatDateNum } from '#lib/utils/date.ts';
	import type { NoticeItem } from '#lib/departure/plan.ts';

	// En bas du profil : arrêter d'être FA (une demande aux admins, si elle est aussi FA), et
	// supprimer son compte bénévole (ce qu'elle suit est rendu à l'association).
	interface Props {
		departure: { blocked: string | null; items: NoticeItem[]; isHost: boolean } | null;
		hostStop: { requestedAt: Date | string | null; cats: { id: string; label: string }[] } | null;
	}

	let { departure, hostStop }: Props = $props();

	const ICONS = { cat: Cat, sos: Siren, form: ClipboardList } as const;
	const COUNT_LABEL = {
		cat: ['chat', 'chats'],
		sos: ['SOS', 'SOS'],
		form: ['demande', 'demandes']
	};
	const groups = $derived(
		(['cat', 'sos', 'form'] as const)
			.map((kind) => ({
				kind,
				list: (departure?.items ?? []).filter((item) => item.kind === kind)
			}))
			.filter((group) => group.list.length > 0)
	);
	const priority = $derived((departure?.items ?? []).filter((item) => item.priority));

	// ===== Supprimer mon compte =====
	let leaveOpen = $state(false);
	let password = $state('');
	let passwordError = $state('');
	let leaving = $state(false);
	$effect(() => {
		if (!leaveOpen) {
			password = '';
			passwordError = '';
		}
	});

	const leaveEnhance: SubmitFunction = () => {
		leaving = true;
		passwordError = '';
		return async ({ result }) => {
			leaving = false;
			if (result.type === 'success') {
				leaveOpen = false;
				toast.success(
					'Votre compte bénévole est supprimé. Merci pour tout ce que vous avez fait 🐾'
				);
				// Déconnectée : retour au site public
				await goto(resolve(''), { invalidateAll: true });
			} else if (result.type === 'failure') {
				const errors = result.data?.errors as Record<string, string[]> | undefined;
				passwordError = errors?.password?.[0] ?? '';
				if (!passwordError) toast.error((result.data?.error as string) ?? 'Erreur');
			}
		};
	};

	// ===== Arrêter d'être FA =====
	let hostStopOpen = $state(false);
	let hostSubmitting = $state(false);
	const hostEnhance: SubmitFunction = () => {
		hostSubmitting = true;
		return async ({ result, update }) => {
			hostSubmitting = false;
			if (result.type === 'success') {
				toast.success(result.data?.message as string);
				hostStopOpen = false;
				await update();
			} else if (result.type === 'failure') {
				toast.error((result.data?.error as string) ?? 'Erreur');
			}
		};
	};
	const catNames = $derived((hostStop?.cats ?? []).map((cat) => cat.label).join(', '));
</script>

{#if departure}
	<!-- Toute la largeur, sous les deux colonnes : les deux actions côte à côte (l'une sous
	     l'autre sur téléphone), chacune avec son explication et son bouton -->
	<Card.Root class="gap-0 py-0">
		<Card.Header class="px-6 py-4">
			<Card.Title class="flex items-center gap-2 text-base">
				<DoorOpen class="size-4 text-primary" aria-hidden="true" />
				Quitter l'association
			</Card.Title>
		</Card.Header>
		<Separator />
		<Card.Content class="grid p-0 text-sm {hostStop ? 'md:grid-cols-2' : ''}">
			<!-- Aussi FA : l'arrêt passe par les admins (elles placent d'abord les chats chez elle) -->
			{#if hostStop}
				<div
					class="flex flex-wrap items-center gap-3 border-b border-border px-6 py-4 md:border-r md:border-b-0 {hostStop.requestedAt
						? 'bg-amber-50'
						: ''}"
				>
					{#if hostStop.requestedAt}
						<Clock class="size-5 shrink-0 text-amber-700" aria-hidden="true" />
						<div class="min-w-0 flex-1">
							<p class="font-medium text-amber-900">
								Arrêt FA demandé le {formatDateNum(new Date(hostStop.requestedAt))}
							</p>
							<p class="text-xs text-amber-800">
								Une admin place vos chats, puis supprime votre profil FA.
							</p>
						</div>
						<form method="POST" action="?/cancelHostStop" use:enhance={hostEnhance}>
							<Button type="submit" variant="outline" size="sm" disabled={hostSubmitting}>
								Annuler ma demande
							</Button>
						</form>
					{:else}
						<HouseHeart class="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
						<div class="min-w-0 flex-1">
							<p class="font-medium">Arrêter d'être famille d'accueil</p>
							<p class="text-xs text-muted-foreground">
								Les admins placent d'abord vos chats. Votre compte bénévole reste.
							</p>
						</div>
						<Button variant="outline" size="sm" onclick={() => (hostStopOpen = true)}>
							Arrêter…
						</Button>
					{/if}
				</div>
			{/if}

			<div class="flex flex-wrap items-center gap-3 px-6 py-4">
				<UserX
					class="size-5 shrink-0 {departure.blocked ? 'text-muted-foreground' : 'text-red-700'}"
					aria-hidden="true"
				/>
				<div class="min-w-0 flex-1">
					<p class="font-medium {departure.blocked ? '' : 'text-red-800'}">
						Supprimer mon compte bénévole
					</p>
					<p class="text-xs text-muted-foreground">
						{#if departure.blocked}
							{departure.blocked}
						{:else if departure.isHost}
							Ce que vous suivez est rendu à l'association. Votre fiche FA et les chats chez vous ne
							changent pas.
						{:else}
							Ce que vous suivez est rendu à l'association. Votre nom reste dans l'historique.
						{/if}
					</p>
				</div>
				{#if departure.blocked}
					<Lock class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
				{:else}
					<Button
						variant="outline"
						size="sm"
						class="border-red-200 text-red-700 hover:bg-red-50 hover:text-red-800"
						onclick={() => (leaveOpen = true)}
					>
						Supprimer…
					</Button>
				{/if}
			</div>
		</Card.Content>
	</Card.Root>

	<!-- ===== Confirmation : ce qui sera rendu, puis le mot de passe ===== -->
	<Dialog.Root bind:open={leaveOpen}>
		<Dialog.Content class="sm:max-w-lg">
			<Dialog.Header>
				<Dialog.Title>Supprimer votre compte bénévole ?</Dialog.Title>
				<Dialog.Description>
					{departure.items.length > 0
						? "Ce que vous suivez sera rendu à l'association :"
						: "Vous ne suivez rien en ce moment : rien n'est à rendre."}
				</Dialog.Description>
			</Dialog.Header>

			{#if groups.length > 0}
				<ul class="grid gap-2 text-sm">
					{#each groups as group (group.kind)}
						{@const Icon = ICONS[group.kind]}
						<li class="flex items-start gap-2 border-b border-border pb-2 last:border-0">
							<Icon class="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
							<span class="min-w-0 flex-1">
								<span class="font-medium">
									{group.list.length}
									{COUNT_LABEL[group.kind][group.list.length > 1 ? 1 : 0]}
								</span>
								<span class="block text-xs text-muted-foreground">
									{group.list.map((item) => `${item.label} (${item.note})`).join(' · ')}
								</span>
							</span>
						</li>
					{/each}
				</ul>
			{/if}
			{#if priority.length > 0}
				<p class="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
					{priority.map((item) => item.label).join(', ')}
					{priority.length > 1 ? 'sont' : 'est'} en adoption à l'essai : les admins en seront prévenues
					en priorité.
				</p>
			{/if}

			<form method="POST" action="?/leaveAssociation" use:enhance={leaveEnhance} class="grid gap-3">
				<PasswordField
					id="leave-password"
					name="password"
					label="Votre mot de passe"
					bind:value={password}
					error={passwordError}
					required
				/>
				<p class="text-xs text-muted-foreground">
					Les admins seront prévenues de votre départ. C'est définitif.
				</p>
				<Dialog.Footer class="gap-2">
					<Button type="button" variant="outline" onclick={() => (leaveOpen = false)}>
						Annuler
					</Button>
					<Button type="submit" variant="destructive" disabled={leaving || !password}>
						{#if leaving}<LoaderCircle class="size-4 animate-spin" />{/if}
						Supprimer mon compte
					</Button>
				</Dialog.Footer>
			</form>
		</Dialog.Content>
	</Dialog.Root>

	<!-- ===== Arrêter d'être FA : la demande ===== -->
	{#if hostStop && !hostStop.requestedAt}
		<Dialog.Root bind:open={hostStopOpen}>
			<Dialog.Content class="sm:max-w-md">
				<Dialog.Header>
					<Dialog.Title>Arrêter d'être famille d'accueil ?</Dialog.Title>
					<Dialog.Description>
						{hostStop.cats.length > 0
							? `Les admins placeront d'abord ${hostStop.cats.length > 1 ? `les ${hostStop.cats.length} chats` : 'le chat'} chez vous (${catNames}) dans une autre famille, puis supprimeront votre profil FA.`
							: 'Aucun chat n’est chez vous : une admin supprimera votre profil FA.'}
						Votre compte bénévole reste.
					</Dialog.Description>
				</Dialog.Header>
				<form method="POST" action="?/requestHostStop" use:enhance={hostEnhance}>
					<Dialog.Footer class="gap-2">
						<Button type="button" variant="outline" onclick={() => (hostStopOpen = false)}>
							Annuler
						</Button>
						<Button type="submit" disabled={hostSubmitting}>
							{#if hostSubmitting}<LoaderCircle class="size-4 animate-spin" />{/if}
							Envoyer la demande
						</Button>
					</Dialog.Footer>
				</form>
			</Dialog.Content>
		</Dialog.Root>
	{/if}
{/if}
