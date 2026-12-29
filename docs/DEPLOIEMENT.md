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
  wget -qO- --header="Authorization: Bearer $CRON_SECRET" --header="Content-Type: application/json" --post-data="{}" http://127.0.0.1:3000/api/cron/weekly-digest
  ```
  (Le `Content-Type: application/json` est indispensable : sans lui, wget envoie un « formulaire »
  sans origine, et la protection CSRF de SvelteKit répond `403 Forbidden`.)
- **Frequency** : `0 8 * * 1` (le lundi à 8 h, heure de l'instance Coolify : Europe/Paris)

Les autres tâches (pauses, news des chats) tournent déjà toutes seules dans le site.

## 8. Le site final (lespattounesducoeur.fr)

Mêmes étapes 1 à 5 et 7, dans un **environnement séparé** du site de test (`production`) :
sa propre base PostgreSQL, ses propres buckets R2 et ses propres clés. Le site de test et le
site final ne partagent rien.

### Ce qui change dans les variables

| Variable                       | Site final                                                                      |
| ------------------------------ | ------------------------------------------------------------------------------- |
| `ORIGIN`, `SITE_URL`           | `https://lespattounesducoeur.fr` (sans « / » final)                             |
| `MAIL_REDIRECT_TO`             | **vide** (tout le monde reçoit ses mails)                                       |
| `SITE_INDEXABLE`               | **vide** pendant la vérification, `true` le jour du lancement (puis redéployer) |
| `SEED_ADMIN_*`, `SEED_CONFIRM` | inutiles : pas de seed sur le site final                                        |
| `RETENTION_APPLY`              | vide au début ; `true` après avoir relu les lignes `[conservation]` des logs    |
| `PUBLIC_UMAMI_*`               | remplies si la mesure d'audience est installée                                  |

Domaines de l'application : `https://lespattounesducoeur.fr` et `https://www.lespattounesducoeur.fr`
(redirigé vers le premier). DNS : les enregistrements A des deux noms pointent vers l'IP du VPS.
Buckets R2 : la règle CORS autorise `https://lespattounesducoeur.fr`.
Mails : le domaine d'envoi est authentifié dans Brevo (SPF et DKIM dans le DNS).

### Remplir la base (une seule fois)

⚠️ **Jamais de seed** sur le site final : il efface toute la base.

Dans Coolify → l'application → **Terminal** :

```bash
npx tsx scripts/setup-storage.ts
npx tsx scripts/import-info-documents.ts
npx tsx scripts/create-admin.ts
```

La dernière commande crée ton compte admin (questions dans le terminal, mot de passe masqué).

### Reprendre les Google Sheets (FA et suivi des SOS)

Les CSV contiennent des données personnelles : ils ne sont ni dans git ni dans l'image.
On les copie dans le conteneur, on importe, puis on les efface.

1. Depuis ton ordinateur, envoyer les fichiers sur le VPS :
   ```bash
   scp prisma/data/import/fa.csv prisma/data/import/sos.csv root@<IP du VPS>:/tmp/
   ```
2. Sur le VPS (en SSH), les copier dans le conteneur du site (son nom : `docker ps`) :
   ```bash
   docker cp /tmp/fa.csv <conteneur>:/tmp/fa.csv
   docker cp /tmp/sos.csv <conteneur>:/tmp/sos.csv
   ```
3. Dans le terminal Coolify, l'essai d'abord, puis l'import (le dossier de l'app n'est pas
   modifiable : le rapport va dans `/tmp`) :
   ```bash
   npx tsx scripts/import-sheets.ts --fa /tmp/fa.csv --sos /tmp/sos.csv --out /tmp/import-report
   npx tsx scripts/import-sheets.ts --fa /tmp/fa.csv --sos /tmp/sos.csv --out /tmp/import-report --apply
   ```
4. Récupérer le rapport si besoin (`docker cp <conteneur>:/tmp/import-report /tmp/`), puis
   effacer les copies : `rm /tmp/fa.csv /tmp/sos.csv` sur le VPS, et dans le conteneur.

### Sauvegardes de la base

Chaque nuit, Coolify copie la base dans un bucket R2 à part, privé et en juridiction UE.

1. **R2** : créer le bucket `pattounes-prod-backups`, juridiction UE, sans accès public ni CORS.
   Créer un jeton d'API **à part** : « Lecture/écriture objet », limité à ce seul bucket.
2. **Coolify → Integrations → Storage → New Storage** (type S3) :
   - Host : l'endpoint R2 **sans** `https://` (`<id-du-compte>.eu.r2.cloudflarestorage.com`) ;
   - Port et Path vides, Bucket `pattounes-prod-backups`, Region `auto` ;
   - « Use path-style URLs » coché, « Skip TLS » décoché.
3. **La base PostgreSQL → Backups → + Add** :
   - Frequency `0 3 * * *` (heure du serveur : UTC) ;
   - **Enable S3**, avec le stockage ci-dessus ;
   - Retention : en local 7 sauvegardes / 7 jours / 2 Go, sur S3 30 / 30 / 0.
     Dans Coolify, `0` veut dire « sans limite » : ne pas tout laisser à 0.
4. **Back Up Now**, puis vérifier le fichier dans le bucket.

Les sauvegardes contiennent des données personnelles. Elles sont gardées 30 jours au plus.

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
