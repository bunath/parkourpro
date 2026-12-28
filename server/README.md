# Parkour Pro : serveur (Node + MariaDB)

Backend du mode en ligne de Parkour Pro. Il remplace le Google Apps Script
historique : authentification, demandes d'accès, joueurs, équipes, historiques
Chase Tag et Speedrun, et état live pour la fenêtre scores.

Le frontend Tauri vit dans `../src`, le code natif dans `../src-tauri`.
Ce dossier est un projet Node séparé, déployé à part sur le serveur personnel.

## Prérequis

- Node >= 22, pnpm 10
- MariaDB >= 10.6 (ou MySQL 8) avec une base dédiée

## Installation

```sh
cd server
cp .env.example .env   # puis renseigner les valeurs
pnpm install
```

Appliquer le schéma (crée la base `parkourpro` et les 10 tables) :

```sh
mysql -u <utilisateur> -p < schema.sql
```

Créer le premier compte admin (indispensable : le circuit d'approbation
exige déjà un admin existant) :

```sh
pnpm create-admin -- <username> <code>
```

Le code fait exactement 6 chiffres. Si l'utilisateur existe déjà, son code
est remplacé et il devient admin.

## Lancement

```sh
pnpm dev      # rechargement automatique (tsx watch)
pnpm build    # compile TypeScript vers dist/
pnpm start    # lance le serveur compile (node dist/src/index.js)
pnpm typecheck
pnpm test     # tests unitaires Vitest (fonctions pures, sans base)
```

Par défaut le serveur écoute sur le port 3001 (`PORT` dans `.env`).

## Variables d'environnement

| Variable              | Défaut                                    | Rôle                                                                                                                                     |
| --------------------- | ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `PORT`                | `3001`                                    | Port d'écoute                                                                                                                            |
| `DB_HOST`             | `127.0.0.1`                               | Hôte MariaDB                                                                                                                             |
| `DB_PORT`             | `3306`                                    | Port MariaDB                                                                                                                             |
| `DB_USER`             | `parkour`                                 | Utilisateur MariaDB                                                                                                                      |
| `DB_PASSWORD`         | ``                                        | Mot de passe MariaDB                                                                                                                     |
| `DB_NAME`             | `parkourpro`                              | Base de données                                                                                                                          |
| `ALLOWED_ORIGINS`     | `tauri://localhost,http://localhost:1420` | Origines CORS autorisées, séparées par des virgules                                                                                      |
| `DISCORD_WEBHOOK_URL` | ``                                        | URL du webhook Discord pour les notifications de demandes d'accès (absente : pas de notification, la demande est quand même enregistrée) |
| `BASE_PATH`           | ``                                        | Chemin de base sous lequel l'API est montée (ex. `/parcours`)                                                                            |

## Authentification

- Connexion par nom d'utilisateur + code à 6 chiffres, vérifié contre
  `code_hash` (bcrypt) en base.
- Le login renvoie un token aléatoire (32 octets) à envoyer ensuite dans
  `Authorization: Bearer <token>`. Le token est stocké haché (SHA-256)
  dans `sessions` et expire après 30 jours.
- Le token est revalidé à chaque requête et `isAdmin` est lu en base :
  le client ne décide jamais de ses propres droits.
- Sans token valide : 401. Avec un token non admin sur une route admin : 403.

## Notifications Discord (demandes d'accès)

EmailJS est abandonné. Quand une demande d'accès est enregistrée
(`POST /api/auth/request-access`), le serveur envoie un message au webhook
Discord configuré par `DISCORD_WEBHOOK_URL`. Le message contient la
référence, le nom complet, l'e-mail, le nom d'utilisateur souhaité, le motif
et la date de la demande.

Créer le webhook dans Discord :

1. Dans le serveur Discord, ouvrir Paramètres du serveur, puis Intégrations,
   puis Webhooks.
2. Cliquer sur Nouveau webhook, choisir le salon qui recevra les demandes,
   puis Copier l'URL du webhook.
3. Coller cette URL dans `.env` comme `DISCORD_WEBHOOK_URL`. L'URL reste
   côté serveur uniquement : elle ne doit jamais apparaître dans le client.

Comportement en cas de problème : si la variable est absente, ou si l'appel
à Discord échoue (réseau, URL invalide, erreur HTTP), un avertissement est
journalisé et la demande est quand même enregistrée, la requête répond
normalement. La notification n'est jamais bloquante.

## Chemin de base et reverse proxy

`BASE_PATH` permet de monter toute l'API sous un chemin, y compris
`/api/health`, pour la servir derrière le reverse proxy existant sans nouveau
port Funnel. Exemple avec `BASE_PATH=/parcours` : la santé répond sur
`/parcours/api/health`, la connexion sur `/parcours/api/auth/login`, et ainsi
de suite. Sans valeur, l'API reste à la racine (`/api/health`).

Exemple de configuration nginx (le chemin complet est transmis tel quel
au serveur) :

```nginx
location /parcours/ {
    proxy_pass http://127.0.0.1:3001;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
}
```

Avec `proxy_pass` sans chemin, nginx transmet l'URI d'origine
(`/parcours/api/...`) au serveur, qui la sert grâce à `BASE_PATH=/parcours`.

## Question ouverte : remise du code après validation

Après approbation d'une demande, l'endpoint
`POST /api/admin/requests/:id/approve` renvoie le code généré au client
admin, une seule fois. Pour l'instant, c'est l'admin qui communique ce code
manuellement au demandeur (par Discord ou un autre canal). Aucun envoi
automatique du code n'est en place : EmailJS est abandonné et aucun autre
canal d'envoi n'a été choisi. La décision reste à prendre : envoyer le code
automatiquement (par Discord en message privé, par e-mail via un autre
service, ou autre), ou garder la remise manuelle.

## API

Toutes les réponses sont du JSON : `{success: true, ...}` ou
`{success: false, error: string}`. Codes HTTP : 400, 401, 403, 404, 500.
Si `BASE_PATH` est défini, toutes les routes ci-dessous sont préfixées par
ce chemin (ex. `/parcours/api/health`).

### Santé

- `GET /api/health` → `{success: true}`

### Authentification

- `POST /api/auth/login` `{username, code}` → `{success, token, username, isAdmin}`
- `POST /api/auth/request-access` `{fullname, email, username, reason}` → `{success, ref}` (ref `REQ-` + horodatage base36)
- `POST /api/auth/change-code` (authentifié) `{oldCode, newCode}` → `{success}` (les autres sessions sont invalidées)
- `POST /api/auth/logout` (authentifié) → `{success}`
- `DELETE /api/auth/account` (authentifié) → `{success}` (compte et données supprimés)

### Administration (admin uniquement)

- `GET /api/admin/requests` → `{success, requests: [{id, ref, fullname, email, username, reason, date, status}]}`
- `POST /api/admin/requests/:id/approve` → `{success, username, email, code}` (le code généré n'est renvoyé qu'ici, une seule fois ; l'admin le communique manuellement au demandeur, voir Question ouverte ci-dessus)
- `POST /api/admin/requests/:id/reject` → `{success}`

### Joueurs (authentifié, données propres à l'utilisateur)

L'`id` est l'UUID stable envoyé par le client (`crypto.randomUUID`) : le
`POST` est un upsert (création ou mise à jour), une modification ne change
jamais l'id. Un UUID déjà pris par un autre utilisateur est refusé (409).

- `GET /api/players` → `{success, players: [{id, name, pseudo}]}` (id : UUID)
- `POST /api/players` `{id, name, pseudo}` → `{success, id}` (l'id renvoyé est celui envoyé)
- `DELETE /api/players/:id` → `{success}` (id : UUID)

### Équipes (authentifié)

- `GET /api/teams` → `{success, teams: [{id, name, playerIds: string[]}]}` (identifiants des joueurs, dans l'ordre)
- `POST /api/teams` `{id, name, playerIds: string[]}` → `{success, id}` (upsert comme les joueurs ; les ids doivent appartenir à l'utilisateur, sinon 400)
- `DELETE /api/teams/:id` → `{success}` (id : UUID)

### Historiques (authentifié)

La compétition complète est envoyée en une fois et stockée comme document
JSON (même structure que l'application historique : `name`, `date`,
`players`, `teams`, `results`, `scores`, `winner`, `manches` pour le chase ;
`rawMs`, `faults`, `penaltyMs`, `totalMs` pour le speedrun). `GET` renvoie
les documents avec leur `id` (UUID du client). Le `POST` est un upsert :
renvoyer le même `id` met à jour la compétition au lieu d'en créer une
nouvelle.

- `GET /api/chase` → `{success, history: [...]}` ; `POST /api/chase` → `{success, id}` ; `DELETE /api/chase/:id` → `{success}`
- `GET /api/speed` → `{success, history: [...]}` ; `POST /api/speed` → `{success, id}` ; `DELETE /api/speed/:id` → `{success}`

### Live (fenêtre scores)

- `POST /api/live` (authentifié) `{state}` → `{success}` (écrase l'état précédent)
- `GET /api/live/:username` (public, sans auth) → `{success, live}` ou `{success, live: null}`

## Schéma

Voir `schema.sql` (10 tables) :

- `users` : comptes, `code_hash` bcrypt, `is_admin`.
- `access_requests` : demandes d'accès (`pending`, `approved`, `rejected`).
- `players`, `teams`, `team_players` : joueurs et équipes par utilisateur.
- `chase_history`, `speed_history` : compétitions, document JSON complet.
- `sessions` : tokens hachés (SHA-256), expiration 30 jours.
- `live_states` : un état live par utilisateur, lu publiquement par username.

Toutes les données d'un utilisateur sont supprimées avec son compte
(`ON DELETE CASCADE`).

## Correspondance avec l'ancien Apps Script

L'ancien backend exposait 20 actions distinctes (`login`, `requestAccess`,
`getRequests`, `approveRequest`, `rejectRequest`, `changeCode`,
`deleteAccount`, `getPlayers`, `getTeams`, `getChase`, `getSpeed`,
`savePlayer`, `deletePlayer`, `saveTeam`, `deleteTeam`, `saveChase`,
`deleteChase`, `saveSpeed`, `deleteSpeed`, `saveLive` : 21 sites d'appel
dans `parkour.html`, `login` et `saveLive` étant appelés deux fois).
Chaque action a son équivalent REST ci-dessus, sauf :

- `getPlayers`, `getTeams`, `getChase`, `getSpeed` : regroupés en `GET`
  sur chaque collection.
- `savePlayer`, `saveTeam`, `saveChase`, `saveSpeed` : `POST` sur chaque
  collection (upsert sur l'UUID du client ; renvoyer le même `id` met à
  jour au lieu de créer).
- `saveLive` : `POST /api/live`, désormais écrit en direct et non plus
  seulement en fin de compétition, pour un vrai live réseau.

Le mock local de `local.html` exposait en plus une action `exportData`
(téléchargement du fichier `.database`) : sans équivalent côté serveur,
l'export reste une fonction locale du client.

## Déploiement sur le serveur personnel (à faire plus tard, avec approbation)

1. Sur le serveur : installer Node 22+ et MariaDB si besoin, créer la base
   et l'utilisateur :
   ```sql
   CREATE DATABASE parkourpro CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   CREATE USER 'parkour'@'localhost' IDENTIFIED BY '<mot-de-passe-fort>';
   GRANT ALL PRIVILEGES ON parkourpro.* TO 'parkour'@'localhost';
   ```
2. Copier ce dossier `server/` sur le serveur (sans `node_modules`, sans `.env`).
3. Sur le serveur : `cp .env.example .env`, renseigner les valeurs,
   `pnpm install`, puis `mysql -u parkour -p parkourpro < schema.sql`.
4. Créer le premier admin : `pnpm create-admin -- <username> <code>`.
5. Lancer en production (par exemple via systemd, en service `parkour-server`,
   avec `pnpm build` puis `pnpm start`), port 3001 en local uniquement,
   exposé derrière le reverse proxy existant (Funnel/Cloudflare) en HTTPS.
   Si l'API doit vivre sous un chemin (ex. `/parcours`), renseigner
   `BASE_PATH` dans `.env` et adapter la configuration du reverse proxy
   (voir section Chemin de base et reverse proxy).
6. Dans l'app Tauri, pointer `ALLOWED_ORIGINS` et l'URL de l'API vers le
   domaine public du serveur.

Ne jamais déployer sur la base existante du serveur sans l'accord explicite
de Nathanaël : ce dossier ne touche à rien d'autre que sa propre base
`parkourpro`.
