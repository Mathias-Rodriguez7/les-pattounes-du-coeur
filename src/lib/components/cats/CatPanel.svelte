<script lang="ts">
	import { page } from '$app/state';
	import CatNotes, { type CatNoteView } from './panel/CatNotes.svelte';
	import { toast } from 'svelte-sonner';
	import * as Card from '#lib/components/ui/card/index.js';
	import Icon from '#lib/components/Icon.svelte';
	import type { CatFull, CatEditData } from '#lib/types/cat.ts';
	import type { HostFull } from '#lib/types/host.ts';
	import type { VolunteerBasic } from '#lib/types/volunteer.ts';
	import { Separator } from '#lib/components/ui/separator/index.js';
	import { hairLabel, getLabel } from '#lib/utils/catHelpers.ts';
	import CatEditForm from './CatEditForm.svelte';
	import { formatAge } from '#lib/utils/age.ts';
	import SectionCard from '../cards/SectionCard.svelte';
	import { CAT_SECTION_CONFIG } from '#lib/constants/cat.ts';
	import CatMediaGallery from './CatMediaGallery.svelte';
	import CatDocuments from './CatDocuments.svelte';
	import CatCares from './CatCares.svelte';
	import CatSosCard from './panel/CatSosCard.svelte';
	import type { LinkableSos } from '#lib/server/sos/queries.ts';
	import type { VeterinarianOption } from '#lib/server/veterinarians/queries.ts';
	import CatSicknesses from './panel/CatSicknesses.svelte';
	import CatVolunteers from './panel/CatVolunteers.svelte';
	import CatPanelHeader from './panel/CatPanelHeader.svelte';
	import CatAdoptionRequests from './panel/CatAdoptionRequests.svelte';
	import CatPlacements from './panel/CatPlacements.svelte';
	import CatPlacementHistory from './panel/CatPlacementHistory.svelte';
	import { ADOPTABLE_STATUSES } from '#lib/constants/adoption.ts';
	import AdoptionCreateDialog from '../forms/panels/AdoptionCreateDialog.svelte';
	import AdoptionFormPanel from '../forms/panels/AdoptionFormPanel.svelte';
	import CatCompatibilityCard from './profile/CatCompatibilityCard.svelte';
	import CatHealthCard from './profile/CatHealthCard.svelte';
	import FreeCatCards from './free/FreeCatCards.svelte';
	import CatTodoBlock from './panel/CatTodoBlock.svelte';
	import type { Task } from '#lib/tasks/tasks.ts';

	interface Props {
		cat: CatFull | null;
		hosts?: HostFull[] | null;
		volunteers?: VolunteerBasic[] | null;
		/** La liste des vétérinaires, pour un nouveau soin */
		veterinarians?: VeterinarianOption[];
		/** Les SOS auxquels rattacher le chat (carte « Signalement ») */
		linkableSos?: LinkableSos[];
		isAdmin?: boolean;
		/** Les notes internes du chat (la page ne les charge que pour qui peut les lire) */
		notes?: CatNoteView[];
		/** Les tâches de la personne sur les chats : le bloc « À faire » garde celles de ce chat */
		tasks?: Task[];
	}

	const {
		cat,
		hosts = [],
		volunteers = [],
		veterinarians = [],
		linkableSos = [],
		isAdmin = false,
		notes = [],
		tasks = []
	}: Props = $props();

	let isEditing = $state(false);
	let editingImage = $state(false);

	// Champs modifiables du chat (uniquement les siens)
	let editData = $state<CatEditData>({
		catNumber: '',
		name: '',
		sex: 'MALE',
		birthDate: new Date(),
		isVisible: true,
		status: 'AVAILABLE',
		hairLength: 'SHORT',
		color: '',
		origin: '',
		isSterilize: false,
		isAlreadySterilized: false,
		vaccinate: 'NO',
		isFivTest: false,
		isDeworming: false,
		description: '',
		isOkCat: null,
		isOkDog: null,
		isOkChild: null,
		outdoorNeed: null,
		isIdentify: false,
		chipId: ''
	});

	const startEditing = () => {
		if (!cat) return;

		editData = {
			catNumber: cat.catNumber ?? '',
			name: cat.name,
			sex: cat.sex,
			birthDate: cat.birthDate ? new Date(cat.birthDate) : new Date(),
			isVisible: cat.isVisible,
			status: cat.status,
			hairLength: cat.hairLength ?? '',
			color: cat.color ?? '',
			origin: cat.origin ?? '',
			isSterilize: cat.isSterilize,
			isAlreadySterilized: cat.isAlreadySterilized,
			vaccinate: cat.vaccinate ?? '',
			isFivTest: cat.isFivTest,
			isDeworming: cat.isDeworming,
			description: cat.description ?? '',
			isOkCat: cat.isOkCat ?? null,
			isOkDog: cat.isOkDog ?? null,
			isOkChild: cat.isOkChild ?? null,
			outdoorNeed: cat.outdoorNeed ?? null,
			isIdentify: cat.isIdentify ?? false,
			chipId: cat.chipId ?? ''
		};

		isEditing = true;
	};

	// CatEditForm appelle update() : les données sont rechargées depuis le serveur
	const handleSuccessfulSave = () => {
		isEditing = false;
	};

	const handleCancelEdit = () => {
		isEditing = false;
	};

	const handleCloseImageEditor = () => {
		editingImage = false;
	};

	// ===== DROITS =====
	// Même règle que le serveur : admin, ou bénévole assigné à ce chat
	// (maladies, documents, soins, adoption : tout ce qui concerne le chat)
	// (le load le calcule : une COMMUNICATION peut aussi modifier un chat qu'elle doit publier)
	const canManageCat = $derived(cat?.canManage ?? (isAdmin || !!cat?.isMine));

	// ===== ADOPTION =====
	// La section 2 affiche l'adoption à la place des placements si le chat est adopté.
	// Si l'adoption est annulée (statut changé), les placements reviennent automatiquement.
	const adoption = $derived(cat?.adoptions?.[0] ?? null);
	const isAdopted = $derived(cat?.status === 'ADOPTED' && adoption !== null);
	// ===== DEMANDES D'ADOPTION DU CHAT (précises, en attente) =====
	// Les traiter depuis la fiche : le panneau de la page Formulaires s'ouvre à la place de la fiche.
	// Une demande traitée (acceptée ou refusée) quitte la liste : le panneau se referme tout seul.
	const pendingRequests = $derived(cat?.forms ?? []);
	let openRequestId = $state<string | null>(null);
	const openRequest = $derived(pendingRequests.find((f) => f.id === openRequestId) ?? null);
	// Adopter depuis la fiche : chat « Disponible » (ADOPTABLE_STATUSES), et droits sur le chat
	let showAdoptDialog = $state(false);
	// Le certificat vétérinaire : obligatoire avant d'adopter (le serveur le revérifie)
	const hasVetCertificate = $derived(
		cat?.documents?.some((doc) => doc.kind === 'VET_CERTIFICATE') ?? false
	);
	function startAdoption() {
		if (hasVetCertificate) {
			showAdoptDialog = true;
			return;
		}
		toast.error('Ajoutez d’abord le certificat vétérinaire dans les documents du chat', {
			action: {
				label: 'Documents',
				onClick: () =>
					document.getElementById('cat-documents')?.scrollIntoView({ behavior: 'smooth' })
			}
		});
	}
	const canAdopt = $derived(
		canManageCat && !!cat && ADOPTABLE_STATUSES.includes(cat.status) && !isAdopted
	);
	// Chat déjà adopté sans adoption enregistrée (repris des anciens tableaux) : on peut
	// l'enregistrer après coup (adoptant, date ; documents facultatifs)
	const canRecordAdoption = $derived(
		canManageCat && !!cat && cat.status === 'ADOPTED' && !isAdopted
	);

	// ===== CHAT LIBRE =====
	// Attrapé, stérilisé, relâché : sa fiche se limite à ses infos, ses soins et ses documents
	const isFree = $derived(cat?.status === 'FREE');

	// La barre d'ancres : les rubriques de la fiche (un chat libre en a moins)
	import SectionNav, { SECTION_SCROLL_MARGIN as SCROLL_MARGIN } from '../layout/SectionNav.svelte';
	const ASSO_SECTIONS = [
		{ id: 'cat-suivi', label: 'Suivi' },
		{ id: 'cat-profil', label: 'Profil' },
		{ id: 'cat-maladies', label: 'Maladies' },
		{ id: 'cat-documents', label: 'Documents' },
		{ id: 'cat-soins', label: 'Soins' },
		{ id: 'cat-historique', label: 'Historique' }
	];
	const FREE_SECTIONS = [
		{ id: 'cat-suivi', label: 'Suivi' },
		{ id: 'cat-soins', label: 'Soins' },
		{ id: 'cat-documents', label: 'Documents' }
	];
</script>

{#if cat}
	{#if openRequest}
		<!-- Traiter une demande : le même panneau que la page Formulaires (modifier, refuser, adopter) -->
		<AdoptionFormPanel
			form={openRequest}
			catData={openRequest.cat}
			{isAdmin}
			onClose={() => (openRequestId = null)}
		/>
	{:else}
		<!-- overflow-clip (et pas hidden) : la photo garde ses coins arrondis, et la barre d'ancres
		     peut rester collée en haut pendant qu'on défile -->
		<!-- gap-0 : la photo de l'en-tête descend jusqu'au trait qui suit -->
		<Card.Root class={!isEditing && !editingImage ? 'gap-0 overflow-clip pt-0' : ''}>
			{#if !isEditing && !editingImage}
				<!-- ============================================================ -->
				<!-- 1. EN-TÊTE : qui est ce chat ?                                 -->
				<!-- ============================================================ -->
				<CatPanelHeader
					{cat}
					{adoption}
					{isAdopted}
					{isAdmin}
					canManage={canManageCat}
					{canAdopt}
					onEditPhoto={() => (editingImage = true)}
					onAdopt={startAdoption}
					{canRecordAdoption}
					onRecordAdoption={() => (showAdoptDialog = true)}
					onEdit={startEditing}
				/>

				{#if isFree}
					<Card.Content class="flex flex-col gap-4 text-sm">
						<Separator />
						<SectionNav sections={FREE_SECTIONS} />
						<CatTodoBlock {cat} {tasks} canManage={canManageCat} />
						<section id="cat-suivi" class="grid gap-4 {SCROLL_MARGIN}">
							<CatVolunteers {cat} volunteers={volunteers ?? []} {isAdmin} />
							<FreeCatCards {cat} canManage={canManageCat} {isAdmin} />
						</section>
						<Separator />
						<div id="cat-soins" class={SCROLL_MARGIN}>
							<CatCares {cat} canManage={canManageCat} {veterinarians} />
						</div>
						<Separator />
						<div id="cat-documents" class={SCROLL_MARGIN}>
							<CatDocuments {cat} canManage={canManageCat} />
						</div>
					</Card.Content>
				{:else}
					<Card.Content class="flex flex-col gap-4 text-sm">
						<Separator />
						<!-- La barre d'ancres : aller directement à une rubrique -->
						<SectionNav sections={ASSO_SECTIONS} />

						<!-- Un seul bloc : ses tâches, puis la liste pour le proposer à l'adoption -->
						<CatTodoBlock {cat} {tasks} canManage={canManageCat} />

						<Separator />

						<!-- ============================================================ -->
						<!-- 2. QUI S'EN OCCUPE : bénévoles + placements (ou adoption)      -->
						<!-- ============================================================ -->
						<section id="cat-suivi" class="grid gap-4 {SCROLL_MARGIN}">
							<!-- Bénévoles et familles d'accueil côte à côte : chaque section prend une place par
							     personne ; quand elles ne tiennent plus sur la ligne, la FA passe dessous -->
							<!-- items-stretch : sur une même ligne, les deux sections ont la même hauteur -->
							<div class="flex flex-wrap items-stretch gap-4">
								<!-- Bénévoles référents (toujours affichés, même après adoption) -->
								<CatVolunteers {cat} volunteers={volunteers ?? []} {isAdmin} />
								<!-- Familles d'accueil -->
								<CatPlacements {cat} hosts={hosts ?? []} {isAdmin} />
							</div>

							<!-- Demandes d'adoption en attente pour ce chat (tant qu'il n'est pas adopté) -->
							{#if !isAdopted}
								<CatAdoptionRequests
									requests={pendingRequests}
									onOpen={(formId) => (openRequestId = formId)}
								/>
							{/if}

							<!-- Les notes internes de l'équipe (signalement n°9) -->
							<CatNotes catId={cat.id} {notes} userId={page.data.user?.id ?? null} {isAdmin} />

							<!-- Le SOS qui l'a fait entrer (ou le rattacher à un SOS saisi) -->
							<CatSosCard {cat} canManage={canManageCat} {linkableSos} />

							<!-- Un ancien chat libre : d'où il vient (stérilisation, relâchage, nourrisseur) -->
							{#if cat.freeInfo}
								<FreeCatCards {cat} canManage={canManageCat} {isAdmin} />
							{/if}
						</section>

						<Separator />

						<!-- ============================================================ -->
						<!-- 3. PROFIL DU CHAT : comment est-il ?                           -->
						<!-- ============================================================ -->
						<div id="cat-profil" class={SCROLL_MARGIN}>
							<!-- Le crayon est dans l'en-tête de la fiche -->
							<SectionCard title="Profil du chat" variant="plain">
								<div class="grid gap-4">
									<!-- PC : 1 + 1 + 2 | Tablette : 2 colonnes | Mobile : 1 -->
									<div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
										<SectionCard
											icon={CAT_SECTION_CONFIG.profile.icon}
											title={CAT_SECTION_CONFIG.profile.label}
											color={CAT_SECTION_CONFIG.profile.color}
											class="lg:col-span-1"
										>
											<!-- La valeur à droite, même sur deux lignes (une origine longue) : text-right -->
											<div class="space-y-1">
												<div class="flex items-center justify-between gap-2">
													<span class="text-muted-foreground">Âge</span>
													<span class="text-right">{formatAge(cat.birthDate)}</span>
												</div>
												<div class="flex items-center justify-between gap-2">
													<span class="text-muted-foreground">Couleur</span>
													<span class="text-right">{cat.color ?? '—'}</span>
												</div>
												<div class="flex items-center justify-between gap-2">
													<span class="text-muted-foreground">Poil</span>
													<span class="text-right">{getLabel(hairLabel, cat.hairLength)}</span>
												</div>
												<div class="flex items-start justify-between gap-2">
													<span class="text-muted-foreground">Origine</span>
													<span class="text-right">{cat.origin ?? '—'}</span>
												</div>
											</div>
										</SectionCard>

										<!-- Les mêmes cartes que le panneau d'une demande d'adoption -->
										<CatCompatibilityCard {cat} class="lg:col-span-1" />
										<CatHealthCard {cat} class="sm:col-span-2" />
									</div>

									{#if cat.description}
										<SectionCard
											icon={CAT_SECTION_CONFIG.description.icon}
											title={CAT_SECTION_CONFIG.description.label}
											color={CAT_SECTION_CONFIG.description.color}
										>
											<p class="text-xs whitespace-pre-line text-muted-foreground">
												{cat.description}
											</p>
										</SectionCard>
									{/if}
								</div>
							</SectionCard>
						</div>

						<Separator />

						<!-- ============================================================ -->
						<!-- 4. MALADIES                                                   -->
						<!-- ============================================================ -->
						<!-- Même règle que les documents et les soins : admin, ou bénévole associée au chat -->
						<div id="cat-maladies" class={SCROLL_MARGIN}>
							<CatSicknesses {cat} canManage={canManageCat} />
						</div>

						<Separator />

						<!-- ============================================================ -->
						<!-- 5. DOCUMENTS                                                  -->
						<!-- ============================================================ -->
						<!-- Même règle que les maladies : admin, ou bénévole associée au chat -->
						<div id="cat-documents" class={SCROLL_MARGIN}>
							<CatDocuments {cat} canManage={canManageCat} />
						</div>

						<Separator />

						<!-- ============================================================ -->
						<!-- 6. SOINS VÉTÉRINAIRES                                         -->
						<!-- ============================================================ -->
						<!-- Même règle que les maladies : admin, ou bénévole associée au chat -->
						<div id="cat-soins" class={SCROLL_MARGIN}>
							<CatCares {cat} canManage={canManageCat} {veterinarians} />
						</div>

						<Separator />

						<!-- ============================================================ -->
						<!-- 7. HISTORIQUE                                                 -->
						<!-- ============================================================ -->
						<div id="cat-historique" class={SCROLL_MARGIN}>
							<CatPlacementHistory {cat} />
						</div>
					</Card.Content>
				{/if}
			{:else if editingImage}
				<Card.Content>
					<CatMediaGallery {cat} canManage={canManageCat} onClose={handleCloseImageEditor} />
				</Card.Content>
			{:else}
				<Card.Content class="space-y-6">
					<CatEditForm
						bind:editData
						catId={cat.id}
						{isAdmin}
						onSuccess={handleSuccessfulSave}
						onCancel={handleCancelEdit}
					/>
				</Card.Content>
			{/if}
		</Card.Root>
	{/if}
	<!-- Le même dialogue que la page Formulaires, sans demande imposée :
	     la bénévole peut en lier une (pré-remplissage) ou adopter « hors formulaire » -->
	{#if canAdopt || canRecordAdoption}
		<AdoptionCreateDialog
			bind:open={showAdoptDialog}
			onCancel={() => (showAdoptDialog = false)}
			catId={cat.id}
			requests={cat.forms ?? []}
			catBirthDate={cat.birthDate}
			canOverrideBlacklist={isAdmin}
			past={canRecordAdoption}
			defaultAdoptedAt={cat.adoptedAt}
		/>
	{/if}
{:else}
	<Card.Root class="flex h-full min-h-60 items-center justify-center">
		<Card.Content class="text-center text-muted-foreground">
			<Icon name="cat" class="mx-auto mb-2 h-8 w-8 opacity-50" />
			<p class="text-sm">Sélectionnez un chat pour voir ses détails</p>
		</Card.Content>
	</Card.Root>
{/if}
