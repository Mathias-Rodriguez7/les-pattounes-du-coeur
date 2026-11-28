# 🐾 Les Pattounes du Cœur

Le site et l'outil de gestion de l'association **Les Pattounes du Cœur**, qui protège les chats errants à Montpellier : sauvetage, soins, stérilisation, sociabilisation en famille d'accueil, puis adoption responsable.

L'application a deux faces :

- **le site public**, pour les visiteurs : adopter un chat, signaler un chat en détresse, devenir bénévole ou famille d'accueil, suivre l'actualité, faire un don ;
- **le dashboard**, pour les bénévoles : suivre chaque chat du SOS jusqu'à l'adoption, gérer les familles d'accueil, les bénévoles, les demandes et la communication.

---

## Sommaire

- [Le site public](#le-site-public)
- [Le dashboard des bénévoles](#le-dashboard-des-bénévoles)
- [Les rôles](#les-rôles)
- [Stack technique](#stack-technique)
- [Démarrer en local](#démarrer-en-local)
- [Commandes utiles](#commandes-utiles)
- [Organisation du code](#organisation-du-code)
- [Conventions](#conventions)

---

## Le site public

| Page                         | Ce qu'on y fait                                                                                                                             |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Accueil `/`                  | Présentation de l'association, chats à l'adoption mis en avant                                                                              |
| Adoptions `/adoptions`       | Les chats disponibles, la fiche de chaque chat, la demande d'adoption (pour un chat précis ou « n'importe quel chat »)                      |
| Agir `/agir`                 | Signaler un chat en détresse (formulaire SOS), déclarer un chat perdu, devenir famille d'accueil, devenir bénévole, proposer un partenariat |
| L'association `/association` | Les news, les conseils, les informations pratiques                                                                                          |
| Don `/don`                   | Soutenir l'association                                                                                                                      |

Chaque formulaire envoyé affiche un écran de remerciement et part par mail à la personne et à l'association. Un SOS envoyé depuis le site arrive dans le dashboard avec le statut « À valider ».

## Le dashboard des bénévoles

L'accès se fait sur invitation : une admin invite une bénévole, qui crée son mot de passe depuis le lien reçu par mail.

| Page                   | Ce qu'on y fait                                                                                                                                                                                                                                                           |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Dashboard**          | Les « À faire » de la semaine (calculés à partir des données), ses statistiques, les avis aux admins (départ d'une bénévole, arrêt d'une FA)                                                                                                                              |
| **Chats**              | La fiche complète de chaque chat : santé, soins, maladies, photos et vidéos, documents (abandon, contrat, certificat véto), bénévoles qui le suivent, placements en famille d'accueil, publication sur le site, réservation, adoption (période d'essai de 6 mois)         |
| **SOS**                | Les signalements : validation par une admin (« À valider » → « À prendre »), prise en charge, triage (danger, nombre de chats, approchable), personnes qui signalent, fusion des doublons, SOS proches, création de la fiche du chat, classement sans suite avec un motif |
| **Familles d'accueil** | Les FA, leurs disponibilités, leurs chats, les propositions de placement en attente, les demandes d'arrêt                                                                                                                                                                 |
| **Bénévoles**          | Les comptes, les rôles, les pauses, les invitations                                                                                                                                                                                                                       |
| **Formulaires**        | Les candidatures (FA, bénévole, partenariat) et les demandes d'adoption, attribuées à une bénévole                                                                                                                                                                        |
| **News**               | Les actualités du site, et les visuels prêts à partager sur Facebook et Instagram                                                                                                                                                                                         |
| **Blacklist**          | Les personnes avec qui l'association ne travaille plus                                                                                                                                                                                                                    |
| **Documents**          | Les documents de référence (charte, guides, contrats types)                                                                                                                                                                                                               |
| **Vétérinaires**       | Les cliniques partenaires et spécialistes                                                                                                                                                                                                                                 |
| **Organigramme**       | Qui fait quoi (bureau, pôles, responsables) et le parcours d'un chat, du SOS à l'adoption. Les admins le modifient directement sur la page                                                                                                                                |
| **Carte**              | Les SOS, les familles d'accueil et les bénévoles sur une carte, avec recherche et liste liées                                                                                                                                                                             |
| **Profil**             | Ses informations, sa pause, le récapitulatif du lundi, quitter l'association                                                                                                                                                                                              |

Un **récapitulatif** des tâches part par mail chaque lundi (tâche planifiée protégée par `CRON_SECRET`).

## Les rôles

| Rôle                         | Accès                                                                                                                                       |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| **Admin**                    | Tout : comptes, familles d'accueil, carte, validation des SOS, organigramme. Les admins sont aussi les « décisionnaires » de l'organigramme |
| **Gestionnaire** (`MANAGER`) | Les chats qu'elle suit, les SOS, les formulaires qui lui sont attribués                                                                     |
| **Communication**            | Comme une gestionnaire, plus les news et la validation des publications de chats                                                            |

Les droits sont vérifiés côté serveur, dans `src/lib/server/permissions/`. Un compte en STOP ou blacklisté est coupé à chaque requête. La dernière admin active ne peut ni perdre son rôle ni quitter l'association.

---

## Stack technique

| Domaine                   | Outils                                                                                                                |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Application               | [SvelteKit](https://svelte.dev/docs/kit) 3, Svelte 5 (runes), TypeScript, `adapter-node`                              |
| Interface                 | Tailwind CSS 4, [shadcn-svelte](https://www.shadcn-svelte.com/) (bits-ui), Lucide, svelte-sonner, LayerChart, Leaflet |
| Formulaires et validation | Zod 4, sveltekit-superforms                                                                                           |
| Base de données           | PostgreSQL 16, Prisma 7 (`@prisma/adapter-pg`)                                                                        |
| Authentification          | Sessions maison (`src/lib/server/sessions.ts`), mots de passe hachés avec argon2                                      |
| Fichiers                  | Stockage compatible S3 (RustFS en local), URL signées pour l'envoi direct depuis le navigateur                        |
| Mails                     | Nodemailer (Mailpit en local)                                                                                         |
| Tests                     | Vitest                                                                                                                |
| Environnement             | Docker Compose, Node 24                                                                                               |

---

## Démarrer en local

### Prérequis

- Docker et Docker Compose
- Node 24 (pour l'éditeur et les commandes hors conteneur)

### Première installation

```bash
# 1. Les variables d'environnement
cp .env.example .env
# puis remplir .env (identifiants Postgres, S3, SMTP…)

# 2. Tout construire, créer la base, le stockage, les données de test et les documents
npm install
npm run db:full-reset
```

L'application est alors disponible sur **http://localhost:5173**.

| Service                                | Adresse               |
| -------------------------------------- | --------------------- |
| Application                            | http://localhost:5173 |
| Mails envoyés (Mailpit)                | http://localhost:8025 |
| Stockage des fichiers (console RustFS) | http://localhost:9001 |
| Postgres (depuis la machine)           | `localhost:5433`      |

### Comptes de test (après le seed)

| Rôle                    | Mot de passe |
| ----------------------- | ------------ |
| Admin                   | `admin123`   |
| Gestionnaire            | `manager123` |
| Communication           | `comm123`    |
| Les 27 autres bénévoles | `password`   |

Les adresses e-mail sont affichées dans la page Bénévoles, ou dans la base.

### Après une modification du schéma Prisma

```bash
docker compose exec app npx prisma migrate dev
docker compose exec app npx prisma generate
docker compose exec app sh -c "npx svelte-kit sync && npx svelte-check"
docker compose restart app
```

> Après `restart`, le conteneur relance `npm install` et `prisma generate` en arrière-plan : attendre le « ready » de Vite avant de relancer `svelte-check`.

---

## Commandes utiles

| Commande                | Effet                                                              |
| ----------------------- | ------------------------------------------------------------------ |
| `npm run dev`           | Le serveur de développement (déjà lancé par Docker)                |
| `npm run check`         | Vérification des types (`svelte-check`)                            |
| `npm run test:run`      | Tous les tests, une fois                                           |
| `npm run lint`          | Prettier et ESLint                                                 |
| `npm run format`        | Formater tout le code                                              |
| `npm run db:migrate`    | Créer et appliquer une migration                                   |
| `npm run db:seed`       | Remplir la base avec les données de test                           |
| `npm run db:full-reset` | Repartir de zéro : conteneurs, base, stockage, seed, documents     |
| `npm run storage:setup` | Créer les buckets S3                                               |
| `npm run info:import`   | Importer les documents de référence (`prisma/data/info-documents`) |

---

## Organisation du code

```
prisma/
  schema.prisma          le modèle de données
  migrations/            l'historique des migrations
  seed.ts                les données de test (chats, SOS, FA, bénévoles, organigramme…)
  data/info-documents/   les documents de référence importés
scripts/                 création du stockage, import des documents
src/
  routes/(app)/          les pages : site public et /dashboard
  routes/api/            médias (envoi, lecture) et tâche planifiée du lundi
  lib/
    server/              tout ce qui ne tourne que sur le serveur
      permissions/       qui a le droit de faire quoi
      <domaine>/         actions, requêtes et mutations par sujet (cats, sos, hosts, volunteers…)
      mailer.ts          les mails envoyés
    components/          les composants, rangés par sujet ; ui/ = shadcn-svelte
    schemas/             les schémas Zod (formulaires et actions)
    constants/           libellés, couleurs, options des listes
    tasks/               les règles des « À faire »
    organigramme/, sos/, departure/, volunteers/…
                         la logique métier pure, testée sans base de données
docs/
  CHARTE.md              le ton et le style des textes
```

---

## Conventions

- **Le ton des textes** : voir [`docs/CHARTE.md`](docs/CHARTE.md). Vouvoiement, phrases courtes, pas de « avec succès » ni de « Veuillez ».
- **Les droits** se vérifient toujours côté serveur, avec les fonctions de `permissions/` (`requireUser`, `requireAdmin`, `canManageCat`…), jamais seulement en cachant un bouton.
- **La logique métier** (règles des tâches, départ d'une bénévole, organigramme, SOS proches…) est écrite en fonctions pures, à côté de leur fichier `.test.ts`.
- **Les données** sont validées avec Zod, à l'entrée de chaque action.
- **Les libellés et les couleurs** viennent de `src/lib/constants/`, pas écrits en dur dans les composants.
- **Les commentaires** sont en français et expliquent le « pourquoi ».
- **Avant chaque commit** : `npm run lint`, `npm run check` et `npm run test:run` sont propres.
