<script lang="ts">
	import * as Chart from '#lib/components/ui/chart/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import { scaleUtc } from 'd3-scale';
	import { Area, AreaChart, ChartClipPath } from 'layerchart';
	import { curveNatural } from 'd3-shape';
	import ChartContainer from '#lib/components/ui/chart/chart-container.svelte';
	import { cubicInOut } from 'svelte/easing';
	import { desktop } from '#lib/utils/media.svelte.ts';
	import { activityTotals, type ActivityMonth } from '#lib/stats/activity.ts';

	// Les vrais chiffres, mois par mois (lib/server/stats/activity.ts) : avant, des valeurs inventées
	let { data }: { data: ActivityMonth[] } = $props();

	// Les clés viennent de chartConfig : une faute de frappe devient une erreur TypeScript
	type ChartKey = keyof typeof chartConfig;

	let timeRange = $state('3y');

	const selectedLabel = $derived.by(() => {
		switch (timeRange) {
			case '1y':
				return '1 an';
			case '2y':
				return '2 ans';
			case '3y':
				return '3 ans';
			default:
				return '3 ans';
		}
	});

	// Les 12, 24 ou 36 derniers mois
	const filteredData = $derived.by(() => {
		const months = timeRange === '1y' ? 12 : timeRange === '2y' ? 24 : 36;
		return data.slice(-months);
	});

	// La phrase sous le graphique : les totaux de la période (et l'équivalent texte du graphique)
	const totals = $derived(activityTotals(filteredData));

	// L'AXE DES DATES : autant d'étiquettes que la largeur le permet.
	// Sur téléphone (~340 px), 10 dates « janv. 2024 » se chevauchaient (signalement n°2) :
	// moins d'étiquettes, et plus courtes (« 2025 », « janv. 25 », « janv. »).
	type DateFormat = Intl.DateTimeFormatOptions;
	const xAxis = $derived.by((): { ticks: number; format: DateFormat } => {
		if (desktop.current) {
			return {
				ticks: timeRange === '1y' ? 6 : timeRange === '2y' ? 8 : 10,
				format: { month: 'short', year: timeRange === '1y' ? undefined : 'numeric' }
			};
		}
		if (timeRange === '3y') return { ticks: 3, format: { year: 'numeric' } };
		if (timeRange === '2y') return { ticks: 4, format: { month: 'short', year: '2-digit' } };
		return { ticks: 4, format: { month: 'short' } };
	});

	const chartConfig = {
		cats: {
			label: 'Chats pris en charge',
			color: 'hsl(35 85% 55%)'
		},
		adoptions: {
			label: 'Adopté',
			color: 'hsl(210 70% 55%)'
		},
		sterilizations: {
			label: 'Stérilisé et libre',
			color: 'hsl(270 60% 60%)'
		}
	} satisfies Chart.ChartConfig;
</script>

<Card.Root class="flex h-full flex-col">
	<Card.Header class="flex flex-col gap-4 sm:flex-row sm:items-center">
		<div class="grid flex-1 gap-1 text-center sm:text-start">
			<Card.Title>Suivi des chats</Card.Title>
			<Card.Description>Activité de l’association sur 1 à 3 ans</Card.Description>
		</div>
		<Select.Root type="single" bind:value={timeRange}>
			<Select.Trigger class="w-40 rounded-lg sm:ms-auto" aria-label="Choisir la période">
				{selectedLabel}
			</Select.Trigger>
			<Select.Content class="rounded-xl">
				<Select.Item value="3y" class="rounded-lg">3 ans</Select.Item>
				<Select.Item value="2y" class="rounded-lg">2 ans</Select.Item>
				<Select.Item value="1y" class="rounded-lg">1 an</Select.Item>
			</Select.Content>
		</Select.Root>
	</Card.Header>
	<Card.Content class="flex flex-1">
		<ChartContainer
			config={chartConfig}
			class="-ml-3 aspect-video max-h-100 w-full"
			aria-label="Graphique de l'activité de l'association sur {selectedLabel} : les chiffres sont résumés sous le graphique"
		>
			<AreaChart
				legend
				data={filteredData}
				x="date"
				xScale={scaleUtc()}
				series={[
					{ key: 'cats', label: chartConfig.cats.label, color: chartConfig.cats.color },
					{
						key: 'adoptions',
						label: chartConfig.adoptions.label,
						color: chartConfig.adoptions.color
					},
					{
						key: 'sterilizations',
						label: chartConfig.sterilizations.label,
						color: chartConfig.sterilizations.color
					}
				]}
				seriesLayout="overlap"
				props={{
					xAxis: {
						ticks: xAxis.ticks,
						format: (v: Date) => v.toLocaleDateString('fr-FR', xAxis.format)
					},
					yAxis: { format: () => '' }
				}}
			>
				{#snippet marks({ context })}
					<defs>
						<linearGradient id="fillexpenses" x1="0" y1="0" x2="0" y2="1">
							<stop offset="5%" stop-color="var(--color-expenses)" stop-opacity={1.0} />
							<stop offset="95%" stop-color="var(--color-expenses)" stop-opacity={0.1} />
						</linearGradient>
						<linearGradient id="filldon" x1="0" y1="0" x2="0" y2="1">
							<stop offset="5%" stop-color="var(--color-don)" stop-opacity={0.8} />
							<stop offset="95%" stop-color="var(--color-don)" stop-opacity={0.1} />
						</linearGradient>
					</defs>
					<ChartClipPath
						initialWidth={0}
						motion={{
							width: { type: 'tween', duration: 1000, easing: cubicInOut }
						}}
					>
						{#each context.series.visibleSeries as s (s.key)}
							<Area
								seriesKey={s.key}
								curve={curveNatural}
								fillOpacity={0.4}
								line={{ class: 'stroke-1' }}
								motion="tween"
								{...s.props}
								fill={chartConfig[s.key as ChartKey]?.color ?? 'gray'}
							/>
						{/each}
					</ChartClipPath>
				{/snippet}
				{#snippet tooltip()}
					<Chart.Tooltip
						labelFormatter={(v: Date) =>
							v.toLocaleDateString('fr-FR', {
								month: 'long',
								year: 'numeric'
							})}
						indicator="line"
					/>
				{/snippet}
			</AreaChart>
		</ChartContainer>
	</Card.Content>
	<Card.Footer class="pt-0">
		<p class="text-sm text-muted-foreground">
			Sur {selectedLabel} :
			<strong class="text-foreground">{totals.cats}</strong> chats pris en charge,
			<strong class="text-foreground">{totals.adoptions}</strong>
			{totals.adoptions > 1 ? 'adoptions' : 'adoption'} et
			<strong class="text-foreground">{totals.sterilizations}</strong>
			{totals.sterilizations > 1 ? 'chats stérilisés et relâchés' : 'chat stérilisé et relâché'}.
		</p>
	</Card.Footer>
</Card.Root>
