<script lang="ts">
	import { enhance, type SubmitFunction } from '$app/forms';
	import { page } from '$app/state';
	import { toast } from 'svelte-sonner';
	import { Check, Circle, CircleCheck, Megaphone, X } from '@lucide/svelte';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Button } from '#lib/components/ui/button/index.ts';
	import TextareaField from '#lib/components/fields/TextareaField.svelte';
	import { canPublishCats } from '#lib/permissions/publication.ts';
	import { formatDateNum } from '#lib/utils/date.ts';
	import type { CatFull } from '#lib/types/cat.ts';
	import {
		publicationChecklist,
		publicationShown,
		type ChecklistItem
	} from '#lib/cats/publicationChecklist.ts';

	// Le circuit de publication, la 2e partie du bloc « À faire » de la fiche (CatTodoBlock) :
	// - pas visible : « Proposer à l'adoption » (la bénévole du chat) ;
	// - proposé : « En attente de validation » ; l'admin et la communication publient ou refusent ;
	// - refusé : le mot de l'équipe, et « Reproposer ».
	interface Props {
		cat: CatFull;
		/** Peut proposer le chat : admin, ou sa bénévole */
		canManage: boolean;
	}

	let { cat, canManage }: Props = $props();

	const mayPublish = $derived(canPublishCats(page.data.user?.role));
	const requested = $derived(!!cat.publicationRequestedAt);
	const requestedBy = $derived(
		cat.publicationRequestedBy
			? `${cat.publicationRequestedBy.profil.firstName} ${cat.publicationRequestedBy.profil.lastName}`
			: null
	);
	// Rien à montrer : déjà visible, pas géré par l'asso, ou personne ne peut agir
	const shown = $derived(publicationShown(cat, canManage, mayPublish));

	// Avant de proposer : la liste de contrôle de l'association (le serveur la revérifie)
	const checklist = $derived(publicationChecklist(cat));
	const readyCount = $derived(checklist.filter((item) => item.ok).length);
	const ready = $derived(readyCount === checklist.length);
	const showChecklist = $derived(!requested && canManage);
	function goTo(item: ChecklistItem) {
		const id = item.fix === 'photo' ? 'cat-publication' : item.fix;
		document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
	}

	let refuseOpen = $state(false);
	let note = $state('');
	let errors = $state<Record<string, string[] | undefined>>({});

	const withToast: SubmitFunction = () => {
		return async ({ result, update }) => {
			if (result.type === 'success') {
				toast.success(result.data?.message as string);
				refuseOpen = false;
				note = '';
				errors = {};
			} else if (result.type === 'failure') {
				errors = (result.data?.errors as Record<string, string[] | undefined>) ?? {};
				toast.error((result.data?.error as string) ?? 'Erreur');
			}
			await update({ reset: false });
		};
	};
</script>

{#if shown}
	<!-- Pas de cadre : c'est le bloc « À faire » qui l'entoure -->
	<div
		class="flex flex-wrap items-center gap-3 px-4 py-3 text-sm first:rounded-t-xl last:rounded-b-xl {requested
			? 'bg-sky-50'
			: cat.publicationRefusedAt
				? 'bg-amber-50'
				: ''}"
	>
		<Megaphone class="size-5 shrink-0 text-primary-text" aria-hidden="true" />
		<!-- min-w-48 : sur téléphone, le texte garde sa largeur et les boutons passent dessous -->
		<div class="min-w-48 flex-1">
			{#if requested}
				<p class="font-medium">Proposé à l’adoption, en attente de validation</p>
				<p class="text-xs text-muted-foreground">
					{requestedBy ? `Par ${requestedBy}, ` : ''}le {formatDateNum(cat.publicationRequestedAt)}
					{mayPublish ? '· vérifiez la fiche, modifiez-la si besoin, puis publiez' : ''}
				</p>
			{:else if cat.publicationRefusedAt}
				<p class="font-medium">Publication refusée le {formatDateNum(cat.publicationRefusedAt)}</p>
				<p class="text-xs whitespace-pre-line text-muted-foreground">
					{cat.publicationRefusalNote}
				</p>
			{:else}
				<p class="text-base font-bold">Pour le proposer à l’adoption</p>
			{/if}
		</div>

		{#if requested && mayPublish}
			<div class="ml-auto flex gap-2">
				<Button size="sm" variant="outline" onclick={() => (refuseOpen = true)}>
					<X class="size-4" /> Refuser
				</Button>
				<form method="POST" action="?/approvePublication" use:enhance={withToast}>
					<input type="hidden" name="catId" value={cat.id} />
					<Button type="submit" size="sm"><Check class="size-4" /> Publier</Button>
				</form>
			</div>
		{:else if !requested && canManage}
			<span class="text-xs font-bold text-primary-text">{readyCount} / {checklist.length}</span>
		{/if}

		{#if showChecklist}
			<!-- La liste de contrôle, sur toute la largeur : coché, ou ce qui manque (cliquable) -->
			<ul class="grid basis-full gap-1">
				{#each checklist as item (item.key)}
					<li class="flex min-h-8 items-center gap-2.5">
						{#if item.ok}
							<CircleCheck class="size-5 shrink-0 fill-green-600 text-white" aria-hidden="true" />
							<span>{item.label}</span>
						{:else}
							<Circle class="size-5 shrink-0 text-muted-foreground/50" aria-hidden="true" />
							<span class="font-semibold">{item.label}</span>
							<button
								type="button"
								class="ml-auto text-right text-xs text-primary-text underline-offset-2 hover:underline"
								onclick={() => goTo(item)}
							>
								{item.fix === 'photo' ? 'Ajouter une photo (en haut)' : item.missing}
							</button>
						{/if}
						<span class="sr-only">{item.ok ? 'fait' : 'à faire'}</span>
					</li>
				{/each}
			</ul>
			<form
				method="POST"
				action="?/requestPublication"
				use:enhance={withToast}
				class="flex basis-full flex-wrap items-center justify-end gap-x-3 gap-y-1 pt-1"
			>
				<span class="text-xs text-muted-foreground">
					L’équipe communication valide ensuite la publication.
				</span>
				<input type="hidden" name="catId" value={cat.id} />
				<Button
					type="submit"
					size="sm"
					disabled={!ready}
					title={ready ? undefined : 'Cochez d’abord toute la liste'}
					variant={cat.publicationRefusedAt ? 'outline' : 'default'}
				>
					{cat.publicationRefusedAt ? 'Reproposer' : 'Proposer à l’adoption'}
				</Button>
			</form>
		{/if}
	</div>

	<Dialog.Root bind:open={refuseOpen}>
		<Dialog.Content size="sm">
			<Dialog.Header>
				<Dialog.Title>Refuser la publication</Dialog.Title>
				<Dialog.Description>
					La bénévole verra votre mot sur la fiche, et pourra reproposer le chat.
				</Dialog.Description>
			</Dialog.Header>
			<form method="POST" action="?/refusePublication" use:enhance={withToast} class="grid gap-4">
				<input type="hidden" name="catId" value={cat.id} />
				<TextareaField
					id="refuse-note-{cat.id}"
					name="note"
					label="Ce qui manque"
					placeholder="Il manque des photos, la description est à compléter…"
					bind:value={note}
					error={errors.note?.[0]}
					required
				/>
				<div class="flex justify-end gap-2">
					<Button type="button" variant="outline" onclick={() => (refuseOpen = false)}
						>Annuler</Button
					>
					<Button type="submit" variant="destructive">Refuser</Button>
				</div>
			</form>
		</Dialog.Content>
	</Dialog.Root>
{/if}
