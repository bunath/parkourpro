import bcrypt from "bcrypt";
import crypto from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { query } from "./db.js";
import type { AuthUser, SessionRow, UserRow } from "./types.js";

// Duree de validite d'une session, en jours.
export const SESSION_DAYS = 30;

// Nombre de tours bcrypt pour le hachage des codes secrets.
const CODE_HASH_ROUNDS = 10;

// Genere un code secret a 6 chiffres (100000 a 999999).
export function generateCode(): string {
  return String(crypto.randomInt(100000, 1000000));
}

// Hache un code secret avec bcrypt.
export async function hashCode(code: string): Promise<string> {
  return bcrypt.hash(code, CODE_HASH_ROUNDS);
}

// Compare un code en clair avec son hachage bcrypt.
export async function verifyCode(code: string, hash: string): Promise<boolean> {
  return bcrypt.compare(code, hash);
}

// Genere un token de session : 32 octets aleatoires, encodé en hexadécimal.
export function generateToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

// Empreinte SHA-256 d'un token, telle que stockee en base.
export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

// Reference de demande d'acces : REQ- + horodatage en base36 majuscules.
export function generateRequestRef(now: number = Date.now()): string {
  return `REQ-${now.toString(36).toUpperCase()}`;
}

// Date d'expiration d'une session creee maintenant.
export function sessionExpiry(now: Date = new Date()): Date {
  return new Date(now.getTime() + SESSION_DAYS * 24 * 60 * 60 * 1000);
}

// Cree une session en base et renvoie le token en clair (a ne montrer qu'une fois).
export async function createSession(userId: number): Promise<string> {
  const token = generateToken();
  const expiresAt = sessionExpiry();
  await query("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)", [
    hashToken(token),
    userId,
    expiresAt,
  ]);
  return token;
}

// Supprime les sessions expirees. Appel opportuniste, jamais bloquant.
export async function pruneExpiredSessions(): Promise<void> {
  try {
    await query("DELETE FROM sessions WHERE expires_at < NOW()");
  } catch {
    // La purge est un menage de fond : un echec ne doit pas casser la requete.
  }
}

export interface AuthedRequest extends Request {
  user?: AuthUser;
  tokenHash?: string;
}

// Valide le token Bearer et charge l'utilisateur. Renvoie null si invalide.
export async function authenticateRequest(req: Request): Promise<AuthUser | null> {
  const header = req.header("Authorization");
  if (!header || !header.startsWith("Bearer ")) return null;
  const token = header.slice("Bearer ".length).trim();
  if (!token) return null;
  const rows = await query<SessionRow[]>(
    `SELECT s.user_id AS userId, s.expires_at AS expiresAt,
            u.username AS username, u.is_admin AS isAdmin
       FROM sessions s
       JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = ?`,
    [hashToken(token)],
  );
  const session = rows[0];
  if (!session) return null;
  if (new Date(session.expiresAt).getTime() < Date.now()) return null;
  return { id: session.userId, username: session.username, isAdmin: session.isAdmin === 1 };
}

// Middleware : requiert un token valide, sinon 401.
export async function requireAuth(
  req: AuthedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const user = await authenticateRequest(req);
    if (!user) {
      res.status(401).json({ success: false, error: "Authentification requise." });
      return;
    }
    req.user = user;
    req.tokenHash = hashToken(req.header("Authorization")!.slice("Bearer ".length).trim());
    next();
  } catch (err) {
    next(err);
  }
}

// Middleware : requiert un token valide d'un compte admin, sinon 401 ou 403.
export async function requireAdmin(
  req: AuthedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  await requireAuth(req, res, () => {
    if (!req.user?.isAdmin) {
      res.status(403).json({ success: false, error: "Acces administrateur requis." });
      return;
    }
    next();
  });
}

// Charge un utilisateur par son nom (insensible a la casse, noms en minuscules).
export async function findUserByUsername(username: string): Promise<UserRow | null> {
  const rows = await query<UserRow[]>(
    "SELECT id, username, code_hash AS codeHash, is_admin AS isAdmin, created_at AS createdAt FROM users WHERE username = ?",
    [username.toLowerCase()],
  );
  return rows[0] ?? null;
}
