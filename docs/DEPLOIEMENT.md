# Déploiement (Coolify)

Ce guide met le site en ligne sur le VPS avec **Coolify**. Il sert pour le site de test
(`test.lespattounesducoeur.fr`), puis pour le site final.

## Comment ça marche

```
GitHub (le code) ──► Coolify fabrique l'image (Dockerfile) ──► le conteneur du site
                                                                  │
                     PostgreSQL (Coolify) ◄───────────────────────┤
                     Cloudflare R2 (photos, documents) ◄──────────┤
                     Brevo (mails) ◄──────────────────────────────┘
```

- **Dockerfile** : l'image de production. Au démarrage, elle applique les migrations
  (`prisma migrate deploy`), puis lance le site sur le port **3000**.
- **Dockerfile.dev** et **docker-compose.yml** : uniquement pour le développement en local.
- **Traefik** (installé avec Coolify) reçoit les visiteurs en https et crée les certificats.

## 1. Relier GitHub à Coolify (une seule fois)

1. Coolify → **Sources** → **+ Add** → **GitHub App**.
2. Suivre les étapes : GitHub demande sur quels dépôts installer l'application.
   Choisir **uniquement** le dépôt du projet.

## 2. Créer la base de données

1. Coolify → le projet → l'environnement **test** → **+ New** → **PostgreSQL** (version 16).
2. Démarrer la base.
3. Copier **Postgres URL (internal)** : c'est la valeur de `DATABASE_URL`.
4. La base n'est **pas** ouverte sur Internet (laisser « Make it publicly available » décoché).

## 3. Créer l'application

1. Même environnement → **+ New** → **Private Repository (with GitHub App)**.
2. Choisir le dépôt et la branche à déployer.
3. **Build Pack** : `Dockerfile`. **Port** : `3000`.
4. **Domains** : `https://test.lespattounesducoeur.fr`.
5. **Environment Variables** : recopier `.env.production.example` et remplacer chaque valeur.
   Les vraies clés vont **uniquement** ici, jamais dans le code ni dans git.

## 4. Déployer

Cliquer sur **Deploy**. Dans les logs, on doit voir :

- la fabrication de l'image (`npm ci`, `npm run build`) ;
- au démarrage : `migrations have been applied` (ou `No pending migrations`) ;
- puis `Listening on http://0.0.0.0:3000`.

Ensuite, à chaque `git push` sur la branche choisie, Coolify redéploie tout seul.

## 5. Vérifier le stockage

Dans Coolify → l'application → **Terminal** :

```bash
npx tsx scripts/setup-storage.ts
```

Le script vérifie que les deux buckets existent et que les clés R2 fonctionnent.
R2 ne gère pas les règles de lecture : la lecture publique du bucket public s'active dans
l'interface Cloudflare (« URL publique »). Le message ℹ️ du script est donc normal.

## 6. Les données de test (site de test uniquement)

Le site de test démarre avec le **seed démo** (`prisma/seed-demo.ts`) : peu de données, mais
chaque cas de l'outil au moins une fois (chat réservé, adoption qui finit bientôt, SOS à
valider, FA qui veut arrêter…). Les personnes de démo portent « (démo) » dans leur nom ; on ne
peut pas se connecter avec leurs comptes, et leurs mails partent dans la boîte de test.

Le seul vrai compte : **ton compte admin**, lu dans les variables de Coolify
`SEED_ADMIN_EMAIL` et `SEED_ADMIN_PASSWORD` (16 caractères minimum).

Le seed **efface toute la base** : en ligne, il refuse de tourner sans
`SEED_CONFIRM=effacer-tout`. Dans Coolify → l'application → **Terminal** :

```bash
SEED_CONFIRM=effacer-tout npx tsx prisma/seed-demo.ts
npx tsx scripts/import-info-documents.ts
```

La seconde commande ajoute les documents d'information (Manuel de la gestionnaire, Convention
FA…). Ensuite : tes clientes remplissent le formulaire bénévole du site, tu valides leurs
candidatures, et elles invitent à leur tour les autres testeurs.

⚠️ Jamais sur le site final : il effacerait les vraies données.
Le seed complet (`prisma/seed.ts`) reste celui du développement en local.

## 7. Le récapitulatif du lundi

Coolify → l'application → **Scheduled Tasks** → **+ Add** :

- **Name** : `Récapitulatif du lundi`
- **Command** :
  ```bash
  wget -qO- --header="Authorization: Bearer $CRON_SECRET" --post-data="" http://127.0.0.1:3000/api/cron/weekly-digest
  ```
- **Frequency** : `0 8 * * 1` (le lundi à 8 h, heure de l'instance Coolify : Europe/Paris)

Les autres tâches (pauses, news des chats) tournent déjà toutes seules dans le site.

## Les mails sur le site de test

Les données de test sont fausses : un mail ne doit pas partir chez un inconnu.
Quand `MAIL_REDIRECT_TO` est rempli :

| Destinataire                                                   | Le mail part…        |
| -------------------------------------------------------------- | -------------------- |
| l'association (`ASSOCIATION_EMAIL`)                            | normalement          |
| une personne qui a un compte, ou une invitation en cours       | normalement          |
| une adresse des fausses données (`@test.com`, `@example.com`…) | à `MAIL_REDIRECT_TO` |
| tout le reste                                                  | à `MAIL_REDIRECT_TO` |

Un mail redirigé porte `[Test → vraie.adresse@…]` dans son sujet et un bandeau jaune.
Sur le site final, **laisser `MAIL_REDIRECT_TO` vide**.

Le code : `src/lib/mail/recipients.ts` (la règle) et `src/lib/server/mailer.ts` (l'envoi).

## En cas de problème

| Symptôme                                                                     | Piste                                                            |
| ---------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Le site ne démarre pas, « Variable … manquante »                             | une variable obligatoire manque dans Coolify (voir `src/env.ts`) |
| Les formulaires renvoient « Cross-site POST form submissions are forbidden » | `ORIGIN` absent ou différent de l'adresse du site                |
| Les photos ne s'affichent pas                                                | `PUBLIC_MEDIA_BASE_URL`, ou l'URL publique du bucket désactivée  |
| L'envoi de fichiers échoue                                                   | la règle CORS du bucket R2 doit autoriser l'adresse du site      |
| Aucun mail ne part                                                           | logs de l'application, puis Brevo → Statistiques → Logs          |
