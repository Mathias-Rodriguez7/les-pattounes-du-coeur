<script module lang="ts">
	/** Une note interne, telle que la fiche l'affiche */
	export type CatNoteView = {
		id: string;
		authorId: string | null;
		authorName: string;
		body: string;
		createdAt: Date | string;
	};
</script>

<script lang="ts">
	import SectionCard from '#lib/components/cards/SectionCard.svelte';
	import TextareaField from '#lib/components/fields/TextareaField.svelte';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { enhance, type SubmitFunction } from '$app/forms';
	import { toast } from 'svelte-sonner';
	import { LoaderCircle, Trash2 } from '@lucide/svelte';

	// Les notes internes d'un chat (signalement n°9) : un fil de commentaires, la plus récente en
	// haut. Visibles des admins, des bénévoles du chat et de la communication ; jamais sur le site.
	// Chacune supprime les siennes, une admin n'importe laquelle (le serveur le revérifie).
	interface Props {
		catId: string;
		notes: CatNoteView[];
		/** La bénévole connectée : elle peut supprimer ses notes */
		userId: string | null;
		isAdmin: boolean;
	}

	let { catId, notes, userId, isAdmin }: Props = $props();

	let open = $state(true);
	let body = $state('');
	let sending = $state(false);
	let deletingId = $state<string | null>(null);

	const when = (date: Date | string) =>
		new Date(date).toLocaleString('fr-FR', {
			day: '2-digit',
			month: '2-digit',
			year: 'numeric',
			hour: '2-digit',
			minute: '2-digit'
		});

	const addNote: SubmitFunction = () => {
		sending = true;
		return async ({ result, update }) => {
			sending = false;
			if (result.type === 'success') {
				body = '';
				toast.success('Note ajoutée');
				await update({ reset: false });
			} else if (result.type === 'failure') {
				toast.error((result.data?.error as string) ?? 'La note n’a pas pu être ajoutée');
			} else {
				toast.error('Une erreur est survenue. Réessayez.');
			}
		};
	};

	const deleteNote: SubmitFunction = ({ formData }) => {
		deletingId = String(formData.get('noteId'));
		return async ({ result, update }) => {
			deletingId = null;
			if (result.type === 'success') {
				toast.success('Note supprimée');
				await update();
			} else if (result.type === 'failure') {
				toast.error((result.data?.error as string) ?? 'La note n’a pas pu être supprimée');
			} else {
				toast.error('Une erreur est survenue. Réessayez.');
			}
		};
	};
</script>

<SectionCard
	icon="note"
	title="Notes internes ({notes.length})"
	color="slate"
	collapsible
	bind:open
>
	<div class="grid gap-3">
		<form method="POST" action="?/addCatNote" use:enhance={addNote} class="grid gap-2">
			<input type="hidden" name="catId" value={catId} />
			<TextareaField
				id="cat-note-{catId}"
				name="body"
				label="Nouvelle note"
				placeholder="Une info pour l’équipe : son caractère, un rendez-vous, un point à surveiller…"
				bind:value={body}
				rows={2}
				disabled={sending}
			/>
			<div class="flex flex-wrap items-center justify-between gap-2">
				<p class="text-xs text-muted-foreground">
					Visible par les admins, les bénévoles du chat et la communication. Jamais sur le site.
				</p>
				<Button type="submit" size="sm" class="rounded-2xl" disabled={sending || !body.trim()}>
					{#if sending}<LoaderCircle class="size-4 animate-spin" aria-hidden="true" />{/if}
					Ajouter la note
				</Button>
			</div>
		</form>

		{#if notes.length > 0}
			<ul class="grid gap-2">
				{#each notes as note (note.id)}
					<li class="relative rounded-xl border border-slate-300 bg-slate-100 p-3 text-sm">
						<p class="flex flex-wrap items-baseline gap-x-2 pr-9">
							<span class="font-semibold">{note.authorName}</span>
							<span class="text-xs text-muted-foreground">{when(note.createdAt)}</span>
						</p>
						<p class="mt-1 wrap-break-word whitespace-pre-line">{note.body}</p>
						{#if isAdmin || (userId && note.authorId === userId)}
							<form
								method="POST"
								action="?/deleteCatNote"
								use:enhance={deleteNote}
								class="absolute top-1.5 right-1.5"
							>
								<input type="hidden" name="noteId" value={note.id} />
								<Button
									type="submit"
									variant="ghost"
									size="icon"
									class="size-8"
									disabled={deletingId === note.id}
									aria-label="Supprimer la note de {note.authorName}"
									title="Supprimer la note"
								>
									<Trash2 class="size-4" aria-hidden="true" />
								</Button>
							</form>
						{/if}
					</li>
				{/each}
			</ul>
		{:else}
			<p class="text-sm text-muted-foreground">Aucune note pour l’instant.</p>
		{/if}
	</div>
</SectionCard>
