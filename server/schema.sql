-- Schema MariaDB de Parkour Pro (mode en ligne).
-- Appliquer avec : mysql -u <user> -p parkourpro < schema.sql
-- Charset utf8mb4 pour les emojis et les noms avec accents.

CREATE DATABASE IF NOT EXISTS parkourpro
  DEFAULT CHARACTER SET utf8mb4
  DEFAULT COLLATE utf8mb4_unicode_ci;

USE parkourpro;

-- Comptes utilisateurs. Le code secret (6 chiffres) est stocke hache (bcrypt).
CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  username VARCHAR(64) NOT NULL,
  code_hash VARCHAR(255) NOT NULL,
  is_admin TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_username (username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Demandes d'acces en attente de validation par un admin.
CREATE TABLE IF NOT EXISTS access_requests (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  ref VARCHAR(32) NOT NULL,
  fullname VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL,
  username VARCHAR(64) NOT NULL,
  reason TEXT NOT NULL,
  status ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_access_requests_ref (ref),
  KEY idx_access_requests_status (status),
  KEY idx_access_requests_username (username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Joueurs d'un utilisateur. L'id est l'UUID stable envoye par le client
-- (crypto.randomUUID) : le POST fait un upsert, une modification ne change
-- jamais l'id, les references portees par les equipes et les historiques
-- restent valides.
CREATE TABLE IF NOT EXISTS players (
  id CHAR(36) NOT NULL,
  owner_user_id BIGINT UNSIGNED NOT NULL,
  name VARCHAR(255) NOT NULL,
  pseudo VARCHAR(255) NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_players_owner (owner_user_id),
  CONSTRAINT fk_players_owner FOREIGN KEY (owner_user_id)
    REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Equipes d'un utilisateur. Les joueurs sont references par nom dans
-- l'application historique, mais la base les lie par id (renommage sans casse).
-- Comme pour les joueurs, l'id est l'UUID stable envoye par le client.
CREATE TABLE IF NOT EXISTS teams (
  id CHAR(36) NOT NULL,
  owner_user_id BIGINT UNSIGNED NOT NULL,
  name VARCHAR(255) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_teams_owner (owner_user_id),
  CONSTRAINT fk_teams_owner FOREIGN KEY (owner_user_id)
    REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS team_players (
  team_id CHAR(36) NOT NULL,
  player_id CHAR(36) NOT NULL,
  position INT NOT NULL DEFAULT 0,
  PRIMARY KEY (team_id, player_id),
  KEY idx_team_players_player (player_id),
  CONSTRAINT fk_team_players_team FOREIGN KEY (team_id)
    REFERENCES teams (id) ON DELETE CASCADE,
  CONSTRAINT fk_team_players_player FOREIGN KEY (player_id)
    REFERENCES players (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Historique des competitions Chase Tag. Le document JSON complet est stocke
-- tel quel (meme structure que l'application historique : name, date, players,
-- teams, results, scores, winner, manches). Les colonnes name et date
-- dupliquent les champs du document pour trier et lister sans parser le JSON.
-- L'id est l'UUID stable envoye par le client (upsert, comme les joueurs).
CREATE TABLE IF NOT EXISTS chase_history (
  id CHAR(36) NOT NULL,
  owner_user_id BIGINT UNSIGNED NOT NULL,
  name VARCHAR(255) NOT NULL,
  date VARCHAR(32) NOT NULL DEFAULT '',
  data JSON NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_chase_owner (owner_user_id),
  CONSTRAINT fk_chase_owner FOREIGN KEY (owner_user_id)
    REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Historique des competitions Speedrun. Meme principe que chase_history
-- (document complet : name, date, players, teams, results, winner).
-- L'id est l'UUID stable envoye par le client (upsert, comme les joueurs).
CREATE TABLE IF NOT EXISTS speed_history (
  id CHAR(36) NOT NULL,
  owner_user_id BIGINT UNSIGNED NOT NULL,
  name VARCHAR(255) NOT NULL,
  date VARCHAR(32) NOT NULL DEFAULT '',
  data JSON NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_speed_owner (owner_user_id),
  CONSTRAINT fk_speed_owner FOREIGN KEY (owner_user_id)
    REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Sessions : un token par connexion, stocke hache (SHA-256), expire apres 30 jours.
CREATE TABLE IF NOT EXISTS sessions (
  token_hash CHAR(64) NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  expires_at DATETIME NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (token_hash),
  KEY idx_sessions_user (user_id),
  KEY idx_sessions_expires (expires_at),
  CONSTRAINT fk_sessions_user FOREIGN KEY (user_id)
    REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Etat live d'un utilisateur (une seule competition en direct a la fois).
-- Lu sans authentification par la fenetre scores, via le nom d'utilisateur.
CREATE TABLE IF NOT EXISTS live_states (
  user_id BIGINT UNSIGNED NOT NULL,
  payload JSON NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id),
  CONSTRAINT fk_live_user FOREIGN KEY (user_id)
    REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
