<script lang="ts">
	import {
		getLocalTimeZone,
		today,
		CalendarDate,
		type CalendarDate as CalendarDateType
	} from '@internationalized/date';
	import * as Popover from '#lib/components/ui/popover/index.js';
	import Calendar from '#lib/components/ui/calendar/calendar.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import ChevronDownIcon from '@lucide/svelte/icons/chevron-down';
	import { fr } from 'date-fns/locale';
	import { format } from 'date-fns';
	import { CAT_MAX_YEARS, yearsAgo } from '#lib/utils/dateLimits.ts';

	interface Props {
		value?: Date;
		name?: string;
		onSelect?: (date: Date) => void;
		error?: string;
		label?: string;
		/** Champ obligatoire : l'astérisque rouge, comme InputField (la règle reste dans le schéma) */
		required?: boolean;
		/**
		 * La première date permise. Par défaut il y a 40 ans (une date liée à un chat) ;
		 * la date de naissance d'une personne passe yearsAgo(PERSON_MAX_YEARS)
		 */
		minValue?: Date;
		/**
		 * La dernière date permise. Par défaut aujourd'hui (une date de naissance, un soin passé…) ;
		 * une date à venir (rappel de vaccin) passe la sienne
		 */
		maxValue?: Date;
		/**
		 * Le mois affiché à l'ouverture quand aucune date n'est choisie (par défaut : la dernière
		 * date permise). Ex. : la fin d'un relais s'ouvre sur le mois de son début
		 */
		openOn?: Date;
	}

	const {
		value,
		name = 'birthDate',
		onSelect,
		error,
		label = 'Date d’anniversaire',
		required = false,
		minValue = yearsAgo(CAT_MAX_YEARS),
		maxValue,
		openOn
	}: Props = $props();

	const toCalendarDate = (date: Date) =>
		new CalendarDate(date.getFullYear(), date.getMonth() + 1, date.getDate());
	const calendarMin = $derived(toCalendarDate(minValue));
	const calendarMax = $derived(maxValue ? toCalendarDate(maxValue) : today(getLocalTimeZone()));

	const id = crypto.getRandomValues(new Uint8Array(4)).reduce((acc, x) => acc + x.toString(16), '');

	let open = $state(false);

	// Le mois affiché à l'ouverture : la date choisie, sinon la date la plus récente permise.
	// Une date de naissance d'adulte s'ouvre ainsi sur « il y a 18 ans », pas sur aujourd'hui (grisé)
	let placeholder = $state<CalendarDateType | undefined>(undefined);
	$effect(() => {
		if (open) placeholder = calendarValue ?? (openOn ? toCalendarDate(openOn) : calendarMax);
	});

	// Se recalcule quand `value` change, mais l'utilisateur peut la modifier via le calendrier
	let calendarValue = $derived<CalendarDateType | undefined>(
		value ? toCalendarDate(value) : undefined
	);

	// Valeur envoyée au serveur, au format AAAA-MM-JJ, sans conversion de fuseau horaire
	const hiddenValue = $derived(calendarValue ? calendarValue.toString() : '');

	const handleValueChange = () => {
		if (calendarValue && onSelect) {
			onSelect(calendarValue.toDate(getLocalTimeZone()));
		}
		open = false;
	};
	import FieldError from './FieldError.svelte';
</script>

<div class="space-y-2">
	{#if label}
		<Label for="{id}-date" class="text-xs font-medium text-gray-700">
			{label}
			{#if required}
				<span class="text-red-500">*</span>
			{/if}
		</Label>
	{/if}

	<!-- ✅ INPUT HIDDEN POUR ENVOYER LA DATE AU SERVER -->
	<input type="hidden" {name} value={hiddenValue} />

	<Popover.Root bind:open>
		<Popover.Trigger id="{id}-date">
			{#snippet child({ props })}
				<!-- aria-invalid + aria-describedby : le message d'erreur est lu avec le champ,
				     et le focus « premier champ en erreur » le trouve (review frontend) -->
				<Button
					{...props}
					variant="outline"
					aria-invalid={error ? 'true' : undefined}
					aria-describedby={error ? `${id}-error` : undefined}
					class="w-full justify-between font-normal {error ? 'border-red-500' : ''}"
				>
					{#if calendarValue}
						{format(calendarValue.toDate(getLocalTimeZone()), 'dd. MM. yyyy', { locale: fr })}
					{:else}
						Sélectionner une date
					{/if}
					<ChevronDownIcon class="h-4 w-4" />
				</Button>
			{/snippet}
		</Popover.Trigger>

		<Popover.Content class="w-auto overflow-hidden p-0" align="start">
			<!-- disableDaysOutsideMonth : les jours grisés des mois voisins ne se cliquent pas.
			     Cliquer le 31/12 d'une année absente de la liste faisait planter la page (signalement n°8) -->
			<Calendar
				type="single"
				bind:value={calendarValue}
				bind:placeholder
				captionLayout="dropdown"
				disableDaysOutsideMonth
				onValueChange={handleValueChange}
				minValue={calendarMin}
				maxValue={calendarMax}
				locale="fr"
			/>
		</Popover.Content>
	</Popover.Root>

	<FieldError id="{id}-error" {error} />
</div>
