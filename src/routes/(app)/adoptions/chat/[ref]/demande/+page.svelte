<script lang="ts">
	import { PAGE_INNER, PAGE_OUTER } from '#lib/constants/layout.ts';
	import { keepDraft } from '#lib/forms/draft.ts';
	import { catParam } from '#lib/cats/catParam.ts';
	import { ArrowLeft } from '@lucide/svelte';
	import Seo from '#lib/components/seo/Seo.svelte';
	import AdoptionRecap, { type RecapBlock } from '#lib/components/adoptions/AdoptionRecap.svelte';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { toast } from 'svelte-sonner';
	import {
		QuickAdoptionFormSchema,
		step1Schema,
		step2Schema
	} from '#lib/schemas/formShema/quickAdoptionForm.ts';
	import { superForm } from 'sveltekit-superforms';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { get } from 'svelte/store';
	import type { PageData } from './$types';
	import { fade, fly } from '#lib/utils/motion.ts';
	import { DISTRICT_OPTIONS } from '#lib/utils/districts.ts';
	import InputField from '#lib/components/fields/InputField.svelte';
	import SelectField from '#lib/components/fields/SelectField.svelte';
	import DatePicker from '#lib/components/fields/DatePicker.svelte';
	import { ADULT_AGE, PERSON_MAX_YEARS, yearsAgo } from '#lib/utils/dateLimits.ts';
	import CheckboxField from '#lib/components/fields/CheckboxField.svelte';
	import TextareaField from '#lib/components/fields/TextareaField.svelte';
	import SectionCard from '#lib/components/cards/SectionCard.svelte';
	import { FORM_SECTION_CONFIG } from '#lib/constants/forms.ts';
	import FormThanks from '#lib/components/forms/FormThanks.svelte';
	import { focusFirstError } from '#lib/forms/formGuard.ts';
	import { setAutofill } from '#lib/forms/autofill.ts';
	import SpamTrap from '#lib/components/forms/SpamTrap.svelte';
	import FormSteps from '#lib/components/forms/FormSteps.svelte';
	import FormStepNav from '#lib/components/forms/FormStepNav.svelte';

	// 🆕 Le type vient du load (cat = { name }, catId, form) : plus besoin de l'écrire à la main
	let { data }: { data: PageData } = $props();

	// Le navigateur peut préremplir les champs (person : contact + adresse postale)
	setAutofill('person');

	// ✅ FORM CONFIG
	// 🆕 superForm ne doit recevoir que les données de DÉPART : il gère ensuite son propre état
	// svelte-ignore state_referenced_locally
	const form = superForm(data.form, {
		validators: zod4Client(QuickAdoptionFormSchema),

		onResult({ result }) {
			// Envoyée : la page affiche « Et maintenant ? » (et un mail de confirmation part)
			if (result.type === 'success') {
				draft.clear();
				sent = true;
				window.scrollTo({ top: 0 });
			}

			// 🆕 400 = champs à corriger (affichés sous chaque champ) ; 500 = le serveur n'a pas pu enregistrer
			if (result.type === 'failure') {
				toast.error(
					result.status === 400
						? 'Corrigez les champs signalés en rouge'
						: ((result.data?.message as string) ?? 'Une erreur s’est produite')
				);
			}
		}
	});

	const { form: formData, enhance, errors } = form;

	// Brouillon gardé dans l'onglet pendant la saisie (lib/forms/draft.ts)
	// Un brouillon par chat ; data.catId ne change pas tant que la page est ouverte
	// svelte-ignore state_referenced_locally
	const draft = keepDraft(`adoption-${data.catId}`, formData, (data) => {
		if (data.birthDate) birthDate = new Date(String(data.birthDate));
	});

	// DatePicker manipule un Date, le schéma attend 'YYYY-MM-DD'
	let birthDate = $state<Date | undefined>(undefined);
	function onBirthDateSelect(date: Date) {
		birthDate = date;
		$formData.birthDate = date.toISOString().split('T')[0] as never;
	}

	// ✅ STATE
	let sent = $state(false);
	let step = $state(1);
	// Le nom des étapes : l'en-tête et le bouton « Suivant : … » (FormSteps, FormStepNav)
	const STEPS = ['Vous', 'Votre foyer'];
	const totalSteps = STEPS.length;

	// 🆕 $derived : si la page se recharge pour un autre chat, le nom suit.
	// Un chat peut ne pas avoir de nom (seulement un numéro) : on prévoit un texte de secours.
	const catName = $derived(data.cat.name ?? 'ce chat');
	// Retour à la page du chat (/adoptions/chat/C2511004)
	const catHref = $derived(
		resolve(`adoptions/chat/${catParam({ id: data.catId, catNumber: data.cat.catNumber })}`)
	);

	// ✅ VALIDATION STEP
	// 🆕 On valide seulement les champs de l'étape, ET on affiche leurs erreurs.
	// Avant : on bloquait le bouton « Suivant » sans rien dire à la personne.
	function validateCurrentStep() {
		const schema = step === 1 ? step1Schema : step2Schema;
		const result = schema.safeParse(get(formData));
		// Les erreurs zod sont une liste d'« issues » : on les regroupe par nom de champ
		const fieldErrors: Record<string, string[]> = {};
		if (!result.success) {
			for (const issue of result.error.issues) {
				const key = String(issue.path[0]);
				(fieldErrors[key] ??= []).push(issue.message);
			}
		}

		errors.update(($errors) => {
			const next = $errors as Record<string, string[] | undefined>;
			// Chaque champ de l'étape reçoit son erreur, ou undefined s'il est devenu valide
			for (const key of Object.keys(schema.shape)) next[key] = fieldErrors[key];
			return $errors;
		});

		if (!result.success) {
			toast.error('Remplissez les champs obligatoires');
			// Le focus allait rester sur « Suivant » : on va au premier champ en erreur
			void focusFirstError();
		}
		return result.success;
	}

	function nextStep() {
		if (!validateCurrentStep()) return;
		if (step < totalSteps) step++;
	}

	function prevStep() {
		if (step > 1) step--;
	}

	// ===== RÉCAPITULATIF AVANT ENVOI (dernière étape) =====
	const optionLabel = (options: readonly { value: string; label: string }[], value: unknown) =>
		options.find((o) => o.value === value)?.label ?? (value ? String(value) : '');
	const frenchDate = (value: unknown) =>
		value ? new Date(String(value)).toLocaleDateString('fr-FR') : '';
	const recapBlocks = $derived<RecapBlock[]>([
		{
			title: 'Vous',
			step: 1,
			rows: [
				{ label: 'Nom', value: `${$formData.firstName ?? ''} ${$formData.lastName ?? ''}`.trim() },
				{ label: 'Né(e) le', value: frenchDate($formData.birthDate) },
				{ label: 'Email', value: $formData.email },
				{ label: 'Téléphone', value: $formData.phone },
				{
					label: 'Adresse',
					value: [
						$formData.address,
						[$formData.postalCode, $formData.city].filter(Boolean).join(' ')
					]
						.filter(Boolean)
						.join(', ')
				},
				{ label: 'Quartier', value: optionLabel(DISTRICT_OPTIONS, $formData.district) }
			]
		}
	]);
</script>

<Seo
	title="Demande d’adoption – Les Pattounes du Cœur"
	description="Demande d’adoption d’un chat des Pattounes du Cœur."
	noindex
/>

<div in:fade={{ duration: 200 }} class={PAGE_OUTER}>
	<div in:fly={{ y: 20, duration: 300 }} class={PAGE_INNER}>
		{#if !sent}
			<a
				href={catHref}
				class="mx-auto mb-4 flex w-full max-w-xl items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
			>
				<ArrowLeft class="size-4" aria-hidden="true" />
				Revoir la fiche de {catName}
			</a>
		{/if}
		<Card.Root class="mx-auto w-full max-w-xl">
			{#if !sent}<Card.Header class="gap-4 text-center">
					<Card.Title as="h1">Trouvez votre futur compagnon</Card.Title>

					<Card.Description class="space-y-3 text-left leading-relaxed">
						<p>
							Vous souhaitez adopter <strong>{catName}</strong>, mais vous ne savez pas encore si
							c’est le bon compagnon pour vous ?
						</p>

						<p>
							Nous pouvons vous aider à voir si {catName} correspond à votre mode de vie.
						</p>

						<p>
							En remplissant ce formulaire, nous analyserons votre profil pour {catName}.
						</p>
					</Card.Description>
				</Card.Header>{/if}

			<Card.Content>
				{#if sent}
					<FormThanks
						kind="ADOPTION_SPECIFIC"
						closeLabel="Voir les autres chats"
						onClose={() => goto(resolve('adoptions/chat'))}
					/>
				{:else if data.cat.reservedAt}
					<!-- Réservé : une famille est en cours, la demande n'est plus possible -->
					<div class="flex flex-col items-center gap-4 py-4 text-center">
						<p class="rounded-xl bg-primary/10 px-4 py-3 text-sm text-primary-text">
							<strong>{catName}</strong> est réservé : une famille est en cours d’adoption.
						</p>
						<p class="text-sm text-muted-foreground">
							D’autres chats attendent encore leur famille.
						</p>
						<Button href={resolve('adoptions/chat')}>Voir les autres chats</Button>
					</div>
				{:else}
					<form method="POST" use:enhance class="space-y-6">
						<!-- Anti-spam : pot de miel + délai de remplissage (vérifiés par le serveur) -->
						<SpamTrap idPrefix="quick-adoption" />
						<FormSteps steps={STEPS} current={step} />
						<!-- 👤 STEP 1 : PROFIL -->
						<div class:hidden={step !== 1} class="space-y-4">
							<SectionCard
								icon={FORM_SECTION_CONFIG.profile.icon}
								title={FORM_SECTION_CONFIG.profile.label}
								color={FORM_SECTION_CONFIG.profile.color}
							>
								<div class="grid grid-cols-2 gap-4">
									<InputField
										id="firstName"
										name="firstName"
										label="Prénom"
										required
										size="sm"
										bind:value={$formData.firstName}
										error={$errors.firstName?.[0]}
									/>
									<InputField
										id="lastName"
										name="lastName"
										label="Nom"
										required
										size="sm"
										bind:value={$formData.lastName}
										error={$errors.lastName?.[0]}
									/>
									<!-- Majeur : rien après « il y a 18 ans », et le calendrier s'ouvre sur cette date -->
									<DatePicker
										minValue={yearsAgo(PERSON_MAX_YEARS)}
										maxValue={yearsAgo(ADULT_AGE)}
										name="birthDate"
										value={birthDate}
										onSelect={onBirthDateSelect}
										label="Date de naissance"
										required
										error={$errors.birthDate?.[0]}
									/>
								</div>
							</SectionCard>

							<SectionCard
								icon={FORM_SECTION_CONFIG.contact.icon}
								title={FORM_SECTION_CONFIG.contact.label}
								color={FORM_SECTION_CONFIG.contact.color}
							>
								<div class="grid grid-cols-2 gap-2">
									<InputField
										id="email"
										name="email"
										label="Email"
										type="email"
										required
										size="sm"
										bind:value={$formData.email}
										placeholder="ex. : jean@exemple.fr"
										error={$errors.email?.[0]}
									/>
									<InputField
										id="phone"
										name="phone"
										label="Téléphone"
										required
										size="sm"
										placeholder="ex. : 06 12 34 56 78"
										bind:value={$formData.phone}
										error={$errors.phone?.[0]}
									/>
								</div>
							</SectionCard>

							<SectionCard
								icon={FORM_SECTION_CONFIG.address.icon}
								title={FORM_SECTION_CONFIG.address.label}
								color={FORM_SECTION_CONFIG.address.color}
							>
								<div class="space-y-4">
									<InputField
										id="address"
										name="address"
										label="Adresse"
										required
										size="sm"
										bind:value={$formData.address}
										placeholder="ex. : 12 rue de la Paix"
										error={$errors.address?.[0]}
									/>
									<div class="grid grid-cols-3 gap-4">
										<InputField
											id="city"
											name="city"
											label="Ville"
											required
											size="sm"
											bind:value={$formData.city}
											placeholder="ex. : Montpellier"
											error={$errors.city?.[0]}
										/>
										<InputField
											id="postalCode"
											name="postalCode"
											label="Code postal"
											required
											size="sm"
											bind:value={$formData.postalCode}
											placeholder="ex. : 34000"
											error={$errors.postalCode?.[0]}
										/>
										{#if $formData.city?.toLowerCase() === 'montpellier'}
											<!-- 🆕 Le schéma dit null pour « aucun quartier », SelectField dit '' -->
											<SelectField
												id="district"
												name="district"
												label="Quartier"
												placeholder="Quartier"
												size="sm"
												options={DISTRICT_OPTIONS}
												bind:value={
													() => $formData.district ?? '', (v) => ($formData.district = v || null)
												}
											/>
										{/if}
									</div>
								</div>
							</SectionCard>

							<p class="text-xs text-muted-foreground">
								<span class="text-destructive">*</span> Champs obligatoires
							</p>
						</div>

						<!-- 🏠 STEP 2 -->
						<div class:hidden={step !== 2} class="space-y-4">
							{#if step === 2}<AdoptionRecap blocks={recapBlocks} onEdit={(n) => (step = n)} />{/if}
							<SectionCard
								icon={FORM_SECTION_CONFIG.home.icon}
								title={FORM_SECTION_CONFIG.home.label}
								color={FORM_SECTION_CONFIG.home.color}
							>
								<div class="space-y-4">
									<InputField
										id="housingSize"
										name="housingSize"
										label="Logement (m²)"
										type="number"
										required
										size="sm"
										bind:value={$formData.housingSize}
										error={$errors.housingSize?.[0]}
									/>

									<CheckboxField
										id="hasGarden"
										name="hasGarden"
										label="J’ai un jardin"
										checked={$formData.hasGarden}
										onChange={(v) => ($formData.hasGarden = v)}
									/>

									{#if $formData.hasGarden}
										<InputField
											id="gardenSize"
											name="gardenSize"
											label="Taille du jardin (m²)"
											type="number"
											size="sm"
											bind:value={$formData.gardenSize}
											error={$errors.gardenSize?.[0]}
										/>
									{/if}
								</div>
							</SectionCard>

							<SectionCard
								icon={FORM_SECTION_CONFIG.animals.icon}
								title={FORM_SECTION_CONFIG.animals.label}
								color={FORM_SECTION_CONFIG.animals.color}
							>
								<div class="space-y-4">
									<CheckboxField
										id="hasPets"
										name="hasPets"
										label="J’ai des animaux"
										checked={$formData.hasPets}
										onChange={(v) => ($formData.hasPets = v)}
									/>

									{#if $formData.hasPets}
										<div class="grid grid-cols-2 gap-4">
											<InputField
												id="numberOfCats"
												name="numberOfCats"
												label="Chats"
												type="number"
												size="sm"
												bind:value={$formData.numberOfCats}
												error={$errors.numberOfCats?.[0]}
											/>
											<InputField
												id="numberOfDogs"
												name="numberOfDogs"
												label="Chiens"
												type="number"
												size="sm"
												bind:value={$formData.numberOfDogs}
												error={$errors.numberOfDogs?.[0]}
											/>
										</div>

										<TextareaField
											id="otherPets"
											name="otherPets"
											label="Autres animaux"
											placeholder="Ex. : lapin, hamster, perroquet…"
											bind:value={$formData.otherPets}
											error={$errors.otherPets?.[0]}
										/>
									{/if}
								</div>
							</SectionCard>

							<SectionCard
								icon={FORM_SECTION_CONFIG.foyer.icon}
								title={FORM_SECTION_CONFIG.foyer.label}
								color={FORM_SECTION_CONFIG.foyer.color}
							>
								<InputField
									id="numberOfChildren"
									name="numberOfChildren"
									label="Enfants"
									type="number"
									required
									size="sm"
									bind:value={$formData.numberOfChildren}
									error={$errors.numberOfChildren?.[0]}
								/>
							</SectionCard>

							<p class="text-xs text-muted-foreground">
								<span class="text-destructive">*</span> Champs obligatoires
							</p>
						</div>

						<!-- NAVIGATION : la même partout (FormStepNav) -->
						<FormStepNav
							{step}
							steps={STEPS}
							submitLabel="Envoyer ma demande"
							onPrev={prevStep}
							onNext={nextStep}
						/>
					</form>
				{/if}
			</Card.Content>
		</Card.Root>
	</div>
</div>
