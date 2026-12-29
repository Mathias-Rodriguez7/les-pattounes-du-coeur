<script lang="ts">
	import { PAGE_INNER, PAGE_OUTER } from '#lib/constants/layout.ts';
	import Seo from '#lib/components/seo/Seo.svelte';
	import * as Accordion from '#lib/components/ui/accordion/index.ts';
	import { Badge } from '#lib/components/ui/badge/index.ts';
	import { FileText, PawPrint, AlertTriangle } from '@lucide/svelte';
	import { Separator } from '#lib/components/ui/separator/index.js';
	import { fade, fly } from '#lib/utils/motion.ts';
	import PageHeader from '#lib/components/layout/PageHeader.svelte';
	import { asset } from '$app/paths';

	// Le protocole est servi par le site (static/documents) : la nouvelle version, et plus de
	// dépendance à un Google Drive. Pour le mettre à jour, remplacer ce fichier.
	const PROTOCOL_URL = asset('documents/protocole-cohabitation-entre-chats.pdf');
</script>

<Seo
	title="Conseils – Les Pattounes du Cœur"
	description="Nos conseils pour bien accueillir et bien vivre avec son chat."
/>

<!-- Les mêmes marges que la page Agir : contenu centré, largeur limitée -->
<div in:fade={{ duration: 200 }} class={PAGE_OUTER}>
	<div in:fly={{ y: 20, duration: 300 }} class={`${PAGE_INNER} flex flex-col gap-6`}>
		<PageHeader
			title="Conseils"
			subtitle="Tous les guides essentiels pour accompagner votre chat."
		/>

		<!-- GRID 3 COL -->
		<div class="grid gap-6 md:grid-cols-2">
			<!-- ================= COHABITATION ================= -->
			<section class="space-y-4 rounded-2xl bg-card p-5 shadow-sm">
				<div class="flex items-center justify-between">
					<h2 class="flex items-center gap-2 text-lg font-semibold">
						<PawPrint class="h-4 w-4" />
						Cohabitation
					</h2>
					<Badge variant="secondary">Guide</Badge>
				</div>

				<Accordion.Root type="single" class="w-full">
					<Accordion.Item value="chat">
						<Accordion.Trigger>Avec un chat</Accordion.Trigger>

						<Accordion.Content class="space-y-3 pt-2 text-sm">
							<p class="text-muted-foreground">
								Protocole pour introduire deux chats progressivement.
							</p>

							<a
								href={PROTOCOL_URL}
								target="_blank"
								rel="noopener"
								class="inline-flex items-center gap-2 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground transition hover:bg-primary-hover"
							>
								📄 Télécharger le protocole
							</a>
						</Accordion.Content>
					</Accordion.Item>

					<Accordion.Item value="chien">
						<Accordion.Trigger>Avec un chien</Accordion.Trigger>

						<Accordion.Content class="space-y-2 pt-2 text-sm">
							<p class="text-muted-foreground">
								Il n’existe pas de protocole spécial chien : celui entre deux chats s’applique
								aussi, avec quelques précautions en plus :
							</p>
							<ul class="list-disc space-y-1 pl-5 text-muted-foreground">
								<li class="text-muted-foreground">
									Installer les gamelles du chat en hauteur pour les rendre inaccessibles au chien
								</li>
								<li class="text-muted-foreground">
									Avant la première rencontre, promener le chien avant pour le défouler afin qu’il
									soit calme pendant la rencontre
								</li>
								<li class="text-muted-foreground">Introduction progressive</li>
							</ul>
							<!-- Un seul protocole (entre chats) : les précautions chien d'abord, puis le document,
							     nommé clairement pour qu'on ne s'étonne pas d'y lire « deux chats » -->
							<a
								href={PROTOCOL_URL}
								target="_blank"
								rel="noopener"
								class="inline-flex items-center gap-2 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground transition hover:bg-primary-hover"
							>
								📄 Télécharger le protocole (entre chats)
							</a>
						</Accordion.Content>
					</Accordion.Item>
				</Accordion.Root>
			</section>

			<!-- ================= PERDU / TROUVÉ ================= -->
			<section class="space-y-4 rounded-2xl bg-card p-5 shadow-sm">
				<div class="flex items-center justify-between">
					<h2 class="flex items-center gap-2 text-lg font-semibold">
						<FileText class="h-4 w-4" />
						Perdu / Trouvé
					</h2>
					<!-- Rouge : « Urgence » en vert ne collait pas au sens (review frontend) -->
					<Badge variant="destructive">Urgence</Badge>
				</div>

				<Accordion.Root type="single">
					<Accordion.Item value="perdu">
						<Accordion.Trigger>Chat perdu</Accordion.Trigger>

						<Accordion.Content class="pt-2">
							<a
								href="https://drive.google.com/file/d/1pLGFdUBs8EqYobSi30-M8oWmdYGA85OB/view?usp=sharing"
								target="_blank"
								class="inline-flex items-center gap-2 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground transition hover:bg-primary-hover"
							>
								📄 Télécharger la fiche
							</a>
						</Accordion.Content>
					</Accordion.Item>

					<Accordion.Item value="trouve">
						<Accordion.Trigger>Chat trouvé</Accordion.Trigger>

						<Accordion.Content class="pt-2">
							<a
								href="https://drive.google.com/file/d/1bbi_so6YKm4HT71rJALpIc17Nx0gDbdC/view?usp=sharing"
								target="_blank"
								class="inline-flex items-center gap-2 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground transition hover:bg-primary-hover"
							>
								📄 Télécharger la fiche
							</a>
						</Accordion.Content>
					</Accordion.Item>
				</Accordion.Root>
			</section>

			<!-- ================= COMPORTEMENT ================= -->
			<section class="space-y-4 rounded-2xl bg-card p-5 shadow-sm md:col-span-2">
				<div class="flex items-center justify-between">
					<h2 class="flex items-center gap-2 text-lg font-semibold">
						<AlertTriangle class="h-4 w-4 text-destructive" />
						Comportement
					</h2>
					<Badge variant="destructive">Important</Badge>
				</div>

				<Accordion.Root type="single">
					<Accordion.Item value="malproprete">
						<Accordion.Trigger>Malpropreté</Accordion.Trigger>
						<Accordion.Content class="space-y-2 pt-2 text-sm text-muted-foreground">
							<p class="text-muted-foreground">
								Pour un chat qui était propre avant, il faut tout d’abord éliminer la piste du
								problème médical en consultant un vétérinaire.
							</p>
							<p class="text-muted-foreground">
								Il peut en effet s’agir d’une cystite par exemple, qui peut causer des problèmes de
								propreté.
							</p>
							<div class="flex">
								<div class="flex-1">
									<p class="text-muted-foreground">
										S’il n’y a pas de problème de santé, cela peut être dû à des changements dans
										l’environnement du chat:
									</p>
									<ul class="list-disc space-y-1 pl-5">
										<li class="text-muted-foreground">Objets déplacés</li>
										<li class="text-muted-foreground">Nouveaux objets</li>
										<li class="text-muted-foreground">Nouveaux bruits</li>
										<li class="text-muted-foreground">Changement d’habitudes</li>
										<li class="text-muted-foreground">Nouveaux habitants dans le logement</li>
									</ul>
									<p class="text-muted-foreground">
										Dans ce cas, il faut chercher la source pour la modifier si possible.
									</p>
								</div>
								<Separator orientation="vertical" class="my-4" />
								<div class="flex-1">
									<p>Quelques conseils qui peuvent fonctionner:</p>
									<ul class="list-disc space-y-1 pl-5">
										<li class="text-muted-foreground">
											Acheter une plus grande litière (dans l’idéal, au moins 1,5 fois la longueur
											du chat)
										</li>
										<li class="text-muted-foreground">
											Enlever la porte et le couvercle dans le cas d’une litière fermée
										</li>
										<li>
											Changer l’emplacement de la litière: endroit calme, en retrait sans être trop
											isolé
										</li>
										<li class="text-muted-foreground">
											Changer le type de substrat utilisé • Installer un deuxième bac
										</li>
									</ul>
								</div>
							</div>
						</Accordion.Content>
					</Accordion.Item>

					<Accordion.Item value="craintif">
						<Accordion.Trigger>Chat craintif</Accordion.Trigger>
						<Accordion.Content class="space-y-2 pt-2 text-sm text-muted-foreground">
							<p class="text-muted-foreground">
								Avant d’arriver chez vous, un minou peut avoir connu beaucoup d’expériences, parfois
								négatives envers l’humain.
							</p>
							<p class="text-muted-foreground">
								Il se peut donc qu’il soit particulièrement craintif.
							</p>
							<p class="text-muted-foreground">
								Pour mettre en confiance ce type de profil, il faut beaucoup de patience et de
								calme.
							</p>
							<p class="text-muted-foreground">Quelques conseils:</p>
							<ul class="list-disc space-y-1 pl-5">
								<li class="text-muted-foreground">
									Leur parler régulièrement, d’une voix douce et posée
								</li>
								<li class="text-muted-foreground">
									Se mettre à leur hauteur pour interagir avec eux
								</li>
								<li class="text-muted-foreground">Ne pas faire de gestes brusques</li>
								<li class="text-muted-foreground">Ne pas punir</li>
								<li class="text-muted-foreground">
									Passer par le jeu et les friandises pour développer leur confiance
								</li>
							</ul>
						</Accordion.Content>
					</Accordion.Item>

					<Accordion.Item value="agressif">
						<Accordion.Trigger>Chat agressif</Accordion.Trigger>
						<Accordion.Content class="pt-2 text-sm">
							<p class="text-muted-foreground">
								Pour un chat qui devient agressif du jour au lendemain, il est nécessaire de
								consulter un vétérinaire pour vérifier que cela n’est pas dû à un problème de santé.
							</p>
							<p class="text-muted-foreground">
								Sans problème médical, cela demande l’intervention d’un.e comportementaliste pour
								définir les causes et les résoudre.
							</p>
							<p class="text-muted-foreground">
								Dans tous les cas, il ne faut pas répondre aux attaques par des gestes violents.
							</p>
						</Accordion.Content>
					</Accordion.Item>
				</Accordion.Root>
			</section>
		</div>
	</div>
</div>
