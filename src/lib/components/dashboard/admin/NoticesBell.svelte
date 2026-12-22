<script lang="ts">
	import { Bell } from '@lucide/svelte';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { buttonVariants } from '#lib/components/ui/button/index.js';
	import { cn } from '#lib/utils.js';
	import StaffNotices from '#lib/components/dashboard/admin/StaffNotices.svelte';
	import type { StaffNoticeView } from '#lib/server/notices.ts';

	// Les avis aux admins derrière une cloche (test UX, bloc Dashboard) : sur téléphone, ils
	// occupaient tout le premier écran. La pastille dit combien attendent un « J'ai vu ».
	let { notices }: { notices: StaffNoticeView[] } = $props();

	let open = $state(false);
	const count = $derived(notices.length);
	const label = $derived(
		count === 0 ? 'Avis : aucun' : `Avis : ${count} ${count > 1 ? 'non lus' : 'non lu'}`
	);
</script>

<Dialog.Root bind:open>
	<Dialog.Trigger
		class={cn(buttonVariants({ variant: 'outline', size: 'icon' }), 'relative size-11 bg-white')}
		aria-label={label}
		title={label}
	>
		<Bell class="size-5" aria-hidden="true" />
		{#if count > 0}
			<span
				class="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-xs font-bold text-primary-foreground"
				aria-hidden="true">{count}</span
			>
		{/if}
	</Dialog.Trigger>
	<Dialog.Content size="lg" class="max-h-[85dvh] overflow-y-auto">
		<Dialog.Header>
			<Dialog.Title class="flex items-center gap-2">
				<Bell class="size-5 text-primary-text" aria-hidden="true" />
				Avis
			</Dialog.Title>
			<Dialog.Description>
				Départs de bénévoles et demandes d’arrêt des FA, pendant 30 jours ou jusqu’à « J’ai vu ».
			</Dialog.Description>
		</Dialog.Header>
		{#if count > 0}
			<StaffNotices {notices} />
		{:else}
			<p class="py-6 text-center text-sm text-muted-foreground">Aucun avis pour le moment.</p>
		{/if}
	</Dialog.Content>
</Dialog.Root>
