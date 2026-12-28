import type { RowDataPacket } from "mysql2";

export interface UserRow extends RowDataPacket {
  id: number;
  username: string;
  codeHash: string;
  isAdmin: number;
  createdAt: string;
}

export interface SessionRow extends RowDataPacket {
  userId: number;
  expiresAt: string;
  username: string;
  isAdmin: number;
}

export interface AccessRequestRow extends RowDataPacket {
  id: number;
  ref: string;
  fullname: string;
  email: string;
  username: string;
  reason: string;
  status: string;
  createdAt: string;
}

export interface PlayerRow extends RowDataPacket {
  id: string;
  name: string;
  pseudo: string;
}

export interface TeamRow extends RowDataPacket {
  id: string;
  name: string;
}

export interface HistoryRow extends RowDataPacket {
  id: string;
  name: string;
  date: string;
  data: string;
}

// Proprietaire d'une ligne, pour refuser qu'un autre utilisateur l'ecrase.
export interface OwnerRow extends RowDataPacket {
  owner_user_id: number;
}

// Utilisateur authentifie, tel que lu en base a chaque requete.
export interface AuthUser {
  id: number;
  username: string;
  isAdmin: boolean;
}
