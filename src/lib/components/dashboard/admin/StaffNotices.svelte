<script lang="ts">
	import { resolve } from '$app/paths';
	import { enhance } from '$app/forms';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Cat, ClipboardList, DoorOpen, HouseHeart, Siren } from '@lucide/svelte';
	import { taskHref } from '#lib/navigation/taskHref.ts';
	import { ENTITY_PAGES, ENTITY_PARAM } from '#lib/navigation/entityPages.ts';
	import { formatDateNum } from '#lib/utils/date.ts';
	import { countsText } from '#lib/departure/plan.ts';
	import type { StaffNoticeView } from '#lib/server/notices.ts';
	import type { NoticeItem } from '#lib/departure/plan.ts';

	// Les avis aux admins (dans la fenêtre de la cloche du dashboard) : une bénévole est partie (ce qui a été rendu à
	// l'association, chaque élément cliquable), une FA demande à arrêter (ses chats à placer).
	// « J'ai vu » : l'avis disparaît pour cette admin seulement.
	let { notices }: { notices: StaffNoticeView[] } = $props();

	const ICONS = { cat: Cat, sos: Siren, form: ClipboardList } as const;
	const hrefOf = (item: Pick<NoticeItem, 'kind' | 'id'>) =>
		taskHref({ kind: item.kind, id: item.id, allForms: true } as never, true);
	const hostHref = (hostId: string) =>
		resolve(`${ENTITY_PAGES.host}?${ENTITY_PARAM}=${encodeURIComponent(hostId)}`);

	const countsOf = (items: NoticeItem[]) => ({
		cats: items.filter((item) => item.kind === 'cat').length,
		sos: items.filter((item) => item.kind === 'sos').length,
		forms: items.filter((item) => item.kind === 'form').length
	});
</script>

{#if notices.length > 0}
	<!-- Affiché dans la fenêtre de la cloche (NoticesBell) : pas de cadre à lui -->
	<section class="grid gap-3" aria-label="Avis aux admins">
		{#each notices as notice (notice.id)}
			<article
				class="flex items-start gap-3 {notices.length > 1
					? 'border-b border-border pb-3 last:border-0 last:pb-0'
					: ''}"
			>
				{#if notice.kind === 'VOLUNTEER_LEFT'}
					<DoorOpen class="mt-0.5 size-5 shrink-0 text-primary-text" aria-hidden="true" />
				{:else}
					<HouseHeart class="mt-0.5 size-5 shrink-0 text-primary-text" aria-hidden="true" />
				{/if}
				<div class="min-w-0 flex-1">
					{#if notice.kind === 'VOLUNTEER_LEFT'}
						<p class="font-semibold">
							{notice.personName} a quitté l’association
							<span class="font-normal text-muted-foreground">
								· {formatDateNum(new Date(notice.createdAt))}</span
							>
						</p>
						<p class="mt-0.5 text-sm">
							{#if notice.items.length > 0}
								{countsText(countsOf(notice.items))}
								{notice.items.length > 1 ? 'ont été rendus' : 'a été rendu'} à l’association.
							{:else}
								Elle ne suivait rien en ce moment.
							{/if}
						</p>
						{#if notice.items.length > 0}
							<ul class="mt-2 flex flex-wrap gap-1.5">
								{#each notice.items as item (item.kind + item.id)}
									{@const Icon = ICONS[item.kind]}
									<li>
										<a
											href={hrefOf(item)}
											class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-colors hover:bg-muted {item.priority
												? 'border-amber-300 bg-amber-50 text-amber-900'
												: 'border-border text-foreground'}"
										>
											<Icon class="size-3.5 shrink-0" aria-hidden="true" />
											<span class="font-medium">{item.label}</span>
											<span class="text-muted-foreground">· {item.note}</span>
										</a>
									</li>
								{/each}
							</ul>
						{/if}
					{:else}
						<p class="font-semibold">
							{notice.personName} demande à ne plus être famille d’accueil
							<span class="font-normal text-muted-foreground">
								· {formatDateNum(new Date(notice.createdAt))}</span
							>
						</p>
						<p class="mt-0.5 text-sm">
							{#if notice.catsAtHome.length > 0}
								{notice.catsAtHome.length > 1
									? `${notice.catsAtHome.length} chats sont encore chez elle : placez-les dans une autre FA,`
									: '1 chat est encore chez elle : placez-le dans une autre FA,'}
								puis supprimez son profil FA.
							{:else}
								Aucun chat chez elle : vous pouvez supprimer son profil FA.
							{/if}
						</p>
						<ul class="mt-2 flex flex-wrap gap-1.5">
							{#each notice.catsAtHome as cat (cat.id)}
								<li>
									<a
										href={hrefOf({ kind: 'cat', id: cat.id })}
										class="inline-flex items-center gap-1.5 rounded-full border border-border px-2.5 py-1 text-xs hover:bg-muted"
									>
										<Cat class="size-3.5" aria-hidden="true" />
										<span class="font-medium">{cat.label}</span>
										<span class="text-muted-foreground">· à placer</span>
									</a>
								</li>
							{/each}
							{#if notice.hostId}
								<li>
									<a
										href={hostHref(notice.hostId)}
										class="inline-flex items-center gap-1.5 rounded-full border border-border px-2.5 py-1 text-xs font-medium text-primary-text hover:bg-muted"
									>
										<HouseHeart class="size-3.5" aria-hidden="true" />
										Ouvrir sa fiche FA
									</a>
								</li>
							{/if}
						</ul>
					{/if}
				</div>
				<form method="POST" action="?/dismissNotice" use:enhance>
					<input type="hidden" name="noticeId" value={notice.id} />
					<Button type="submit" variant="outline" size="sm">J’ai vu</Button>
				</form>
			</article>
		{/each}
	</section>
{/if}
