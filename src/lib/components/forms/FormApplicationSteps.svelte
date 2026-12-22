<script lang="ts">
	import StepTrail, { type TrailStep } from '#lib/components/layout/StepTrail.svelte';

	// Où en est une candidature bénévole ou famille d'accueil, d'un coup d'œil (test UX) :
	// Reçue → Étudiée (« Je m'en occupe ») → Invitation envoyée → Acceptée (compte créé).
	// Refusée : la frise s'arrête en rouge. Lien expiré : l'étape « Invitation » en rouge.
	interface Props {
		form: {
			status: string;
			invitation?: { expired: boolean } | null;
		};
	}

	let { form }: Props = $props();

	const steps = $derived.by((): TrailStep[] => {
		const status = form.status;
		if (status === 'REJECTED') {
			return [
				{ label: 'Reçue', state: 'done' },
				{ label: 'Étudiée', state: 'done' },
				{ label: 'Refusée', state: 'failed' }
			];
		}
		const invited = !!form.invitation || status === 'APPROVED';
		const studied = status !== 'PENDING' || invited;
		return [
			{ label: 'Reçue', state: 'done' },
			{ label: 'Étudiée', state: studied ? 'done' : 'current' },
			{
				label: form.invitation?.expired ? 'Lien expiré' : 'Invitation envoyée',
				state: form.invitation?.expired ? 'failed' : invited ? 'done' : studied ? 'current' : 'todo'
			},
			{
				label: 'Acceptée',
				state: status === 'APPROVED' ? 'done' : invited ? 'current' : 'todo'
			}
		];
	});
</script>

<div class="rounded-xl border border-border px-3 py-3">
	<StepTrail {steps} label="Où en est la candidature" />
</div>
