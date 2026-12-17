<script lang="ts">
	import { Separator } from '#lib/components/ui/separator/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { Input } from '#lib/components/ui/input/index.ts';
	import { Switch } from '#lib/components/ui/switch/index.js';
	import { LoaderCircle, Plus, X } from '@lucide/svelte';
	import { enhance } from '$app/forms';
	import InputField from '#lib/components/fields/InputField.svelte';
	import VolunteerCombobox from '#lib/components/volunteers/VolunteerCombobox.svelte';
	import type { OrgMember, OrgPole } from '#lib/organigramme/build.ts';
	import OrgIconPicker from './OrgIconPicker.svelte';
	import PoleColorPicker from './PoleColorPicker.svelte';
	import OrgDeleteForm from './OrgDeleteForm.svelte';
	import { orgSubmit } from './submit.ts';

	// Créer un pôle (pole = null) ou le modifier : nom, couleur, icône, et ses membres
	// (responsable, fonction : « Gestion et trappage »…). La liste complète part en JSON.
	interface Props {
		open: boolean;
		pole: OrgPole | null;
		choices: { id: string; name: string }[];
		/** Les fonctions déjà utilisées, proposées en saisie */
		fonctions: string[];
	}

	let { open = $bindable(), pole, choices, fonctions }: Props = $props();

	let name = $state('');
	let color = $state('amber');
	let icon = $state<string | null>(null);
	let members = $state<OrgMember[]>([]);
	let chosen = $state('');
	let busy = $state(false);

	$effect(() => {
		if (!open) return;
		name = pole?.name ?? '';
		color = pole?.color ?? 'amber';
		icon = pole?.icon ?? null;
		members = pole ? pole.members.map((m) => ({ ...m })) : [];
		chosen = '';
	});

	const nameOf = (id: string) => choices.find((c) => c.id === id)?.name ?? 'Bénévole';
	const available = $derived(choices.filter((c) => !members.some((m) => m.volunteerId === c.id)));
	// Les responsables d'abord, puis par fonction et par nom
	const sorted = $derived(
		[...members].sort(
			(a, b) =>
				Number(b.isLead) - Number(a.isLead) ||
				(a.fonction ?? '').localeCompare(b.fonction ?? '') ||
				nameOf(a.volunteerId).localeCompare(nameOf(b.volunteerId))
		)
	);

	function add() {
		if (!chosen) return;
		// La fonction du dernier ajout est reprise : on ajoute souvent plusieurs personnes d'un coup
		const last = members.at(-1);
		members = [
			...members,
			{ volunteerId: chosen, isLead: false, fonction: last && !last.isLead ? last.fonction : null }
		];
		chosen = '';
	}
	const update = (id: string, patch: Partial<OrgMember>) =>
		(members = members.map((m) => (m.volunteerId === id ? { ...m, ...patch } : m)));
</script>

<Dialog.Root bind:open>
	<Dialog.Content class="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
		<Dialog.Header>
			<Dialog.Title>{pole ? `Modifier ${pole.name}` : 'Nouveau pôle'}</Dialog.Title>
			<Dialog.Description>
				Les membres apparaissent dans l’organigramme, regroupés par fonction.
			</Dialog.Description>
		</Dialog.Header>

		<form
			id="pole-form"
			method="POST"
			action="?/savePole"
			use:enhance={orgSubmit(
				(v) => (busy = v),
				() => (open = false)
			)}
			class="grid gap-5"
		>
			{#if pole}<input type="hidden" name="poleId" value={pole.id} />{/if}
			<InputField
				id="pole-name"
				name="name"
				label="Nom du pôle"
				placeholder="Pôle SOS"
				bind:value={name}
				required
			/>
			<PoleColorPicker bind:value={color} />
			<OrgIconPicker bind:value={icon} />

			<fieldset class="grid gap-2">
				<legend class="mb-2 text-sm font-medium">Membres · {members.length}</legend>
				{#if sorted.length}
					<ul class="divide-y rounded-lg border border-border/70">
						{#each sorted as member (member.volunteerId)}
							<li class="flex flex-wrap items-center gap-x-3 gap-y-2 p-2">
								<span class="min-w-0 flex-1 truncate text-sm font-medium">
									{nameOf(member.volunteerId)}
								</span>
								<label class="flex items-center gap-2 text-xs text-muted-foreground">
									<Switch
										size="sm"
										checked={member.isLead}
										onCheckedChange={(v) => update(member.volunteerId, { isLead: v })}
									/>
									Responsable
								</label>
								{#if !member.isLead}
									<Input
										list="pole-fonctions"
										value={member.fonction ?? ''}
										oninput={(e) =>
											update(member.volunteerId, { fonction: e.currentTarget.value || null })}
										placeholder="Fonction (ex. : Trappage)"
										aria-label="Fonction de {nameOf(member.volunteerId)}"
										class="h-8 w-full text-sm sm:w-52"
									/>
								{/if}
								<Button
									type="button"
									variant="ghost"
									size="icon"
									aria-label="Retirer {nameOf(member.volunteerId)}"
									onclick={() =>
										(members = members.filter((m) => m.volunteerId !== member.volunteerId))}
								>
									<X class="size-4" />
								</Button>
							</li>
						{/each}
					</ul>
				{:else}
					<p class="text-sm text-muted-foreground">
						Personne dans ce pôle. Un pôle sans membre n’apparaît pas dans l’organigramme (il peut
						servir aux bandes du parcours).
					</p>
				{/if}
				<div class="flex gap-2">
					<div class="min-w-0 flex-1">
						<VolunteerCombobox volunteers={available} bind:value={chosen} name="" />
					</div>
					<Button type="button" variant="outline" onclick={add} disabled={!chosen}>
						<Plus class="size-4" /> Ajouter
					</Button>
				</div>
				<datalist id="pole-fonctions">
					{#each fonctions as f (f)}<option value={f}></option>{/each}
				</datalist>
			</fieldset>
			<input type="hidden" name="members" value={JSON.stringify(members)} />
		</form>

		<Separator />
		<div class="flex flex-wrap items-center justify-between gap-2">
			{#if pole}
				<OrgDeleteForm
					action="?/deletePole"
					id={pole.id}
					label="Supprimer le pôle"
					warning="Ses membres le quittent ; les cartes du parcours perdent leur couleur."
					onDone={() => (open = false)}
				/>
			{:else}
				<span></span>
			{/if}
			<div class="flex gap-2">
				<Button type="button" variant="outline" onclick={() => (open = false)}>Annuler</Button>
				<Button type="submit" form="pole-form" disabled={busy}>
					{#if busy}<LoaderCircle class="size-4 animate-spin" />{/if}
					Enregistrer
				</Button>
			</div>
		</div>
	</Dialog.Content>
</Dialog.Root>
