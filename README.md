# Parkour Pro

Application de bureau pour gerer des competitions de chase tag et de speedrun :
joueurs, equipes, arene en direct et historiques.

## Etat

Version 0.1.0 : la reecriture est complete et verifiee (voir `CHANGELOG.md`).

Fonctionnel :

- Page d'accueil (landing) avec choix du mode, telechargement et code source.
- Mode en ligne : connexion (nom + code 6 chiffres, session 30 jours),
  demande d'acces, changement de code, suppression de compte, administration
  des demandes (approbation / refus).
- Mode local : ouverture ou creation d'un fichier `.database` (3 etapes :
  fichier, compte, code), import des anciens fichiers, sauvegarde explicite.
- Joueurs et equipes (creation, renommage, suppression, constructeur
  d'equipes avec glisser-deposer et repartition automatique).
- Chase Tag : assistant de creation, arene en direct (chrono, touchee /
  echappee, selection manuelle entre les manches), historique et detail.
- Speedrun : assistant de creation (solo / equipe, ordre auto / manuel),
  arene en direct (chrono, fautes avec penalite), historique et detail.
- Fenetre scores separee : compte a rebours, vue chase / speedrun, podium.
- Mon Compte : export / import JSON des donnees, suppression du compte.
- Acrobaties : emplacement reserve (aucune regle definie pour l'instant).

Backend en ligne dans `server/` (Node + MariaDB) : authentification par
token, demandes d'acces avec notification Discord cote serveur, joueurs,
equipes, historiques et etat live. Les identifiants sont des UUID stables
cote client et serveur, les POST sont des upserts (voir
`docs/architecture.md`).

Non fait (voir `CHANGELOG.md`, section « Reste ouvert ») :

- Le build Tauri (`pnpm tauri build`) n'a pas ete compile ici (pas de
  toolchain Rust sur cette machine).
- Le schema MariaDB n'a pas ete teste contre une vraie base.
- L'algorithme « tag auto » reprend les regles de l'application historique ;
  il reste a le refaire selon les vraies regles, a trancher avec Nathanael.

## Stack

- Tauri 2 + React 19 + TypeScript + Vite
- Tailwind CSS 4
- Zustand (store), lucide-react (icones)
- Vitest, ESLint 9, Prettier
- Plugins Tauri : dialog, fs, updater, process
- Serveur : Node 22 + Express + MariaDB (`server/`)

## Commandes

```sh
pnpm install
pnpm dev        # interface web seule, port 1420
pnpm tauri dev  # application Tauri complete
pnpm build      # build web (dist/)
pnpm tauri build
pnpm typecheck
pnpm lint
pnpm test       # 96 tests (Vitest)
pnpm format
```

Node >= 22 requis. Le build Tauri demande en plus une toolchain Rust
(`cargo`), absente de cette machine.

Serveur (dans `server/`, projet separe) :

```sh
cd server
cp .env.example .env   # puis renseigner les valeurs
pnpm install
pnpm typecheck
pnpm test              # 40 tests (Vitest, sans base)
pnpm build
pnpm dev               # rechargement automatique, port 3001
```

Voir `server/README.md` pour le schema MariaDB, les variables
d'environnement et le deploiement.

## Configurer l'API en ligne

Tant que `API_BASE_URL` est vide (`src/lib/constants.ts`), le mode en ligne
est indisponible et seule l'authentification locale fonctionne. Pour
l'activer, renseigner l'URL publique de l'API (en production, derriere le
reverse proxy existant, sous un chemin propre comme `/parcours`, sans
nouveau port Funnel et sans port en dur). Cote serveur, `BASE_PATH`
(`server/.env`) monte toute l'API sous ce meme chemin. Voir
`server/README.md`, sections « Chemin de base et reverse proxy » et
« Deploiement ».

## Structure

Voir `docs/architecture.md`.

## Tester

Voir `TESTER.md` : scenarios pas a pas (landing, auth en ligne et locale,
wizards chase et speedrun, arenes, fenetre scores, export / import,
suppression de compte).
