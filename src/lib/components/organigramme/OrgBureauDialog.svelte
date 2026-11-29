<script lang="ts">
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { LoaderCircle, X } from '@lucide/svelte';
	import { enhance } from '$app/forms';
	import VolunteerCombobox from '#lib/components/volunteers/VolunteerCombobox.svelte';
	import { BUREAU_ROLE } from '#lib/constants/organigramme.ts';
	import type { Organigramme } from '#lib/organigramme/build.ts';
	import { orgSubmit } from './submit.ts';

	// Le bureau : une bénévole par fonction (ou personne)
	interface Props {
		open: boolean;
		bureau: Organigramme['bureau'];
		choices: { id: string; name: string }[];
	}

	let { open = $bindable(), bureau, choices }: Props = $props();

	type Role = keyof typeof BUREAU_ROLE;
	const roles = Object.keys(BUREAU_ROLE) as Role[];
	let values = $state<Record<Role, string>>({
		PRESIDENT: '',
		VICE_PRESIDENT: '',
		TREASURER: '',
		SECRETARY: ''
	});
	let busy = $state(false);

	// À chaque ouverture : on repart du bureau actuel
	$effect(() => {
		if (!open) return;
		for (const role of roles) values[role] = bureau.find((p) => p.bureauRole === role)?.id ?? '';
	});
</script>

<Dialog.Root bind:open>
	<Dialog.Content class="sm:max-w-lg">
		<Dialog.Header>
			<Dialog.Title>Modifier le bureau</Dialog.Title>
			<Dialog.Description>Une bénévole par fonction. Laissez vide si personne.</Dialog.Description>
		</Dialog.Header>
		<form
			method="POST"
			action="?/saveBureau"
			use:enhance={orgSubmit(
				(v) => (busy = v),
				() => (open = false)
			)}
			class="grid gap-4"
		>
			{#each roles as role (role)}
				<div class="grid gap-1.5">
					<span class="text-sm font-medium">{BUREAU_ROLE[role]}</span>
					<div class="flex gap-2">
						<div class="min-w-0 flex-1">
							<VolunteerCombobox
								volunteers={choices}
								bind:value={values[role]}
								name={role}
								placeholder="Personne"
							/>
						</div>
						{#if values[role]}
							<Button
								type="button"
								variant="ghost"
								size="icon"
								aria-label="Retirer la {BUREAU_ROLE[role].toLowerCase()}"
								onclick={() => (values[role] = '')}
							>
								<X class="size-4" />
							</Button>
						{/if}
					</div>
				</div>
			{/each}
			<Dialog.Footer>
				<Button type="button" variant="outline" onclick={() => (open = false)}>Annuler</Button>
				<Button type="submit" disabled={busy}>
					{#if busy}<LoaderCircle class="size-4 animate-spin" />{/if}
					Enregistrer
				</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>
