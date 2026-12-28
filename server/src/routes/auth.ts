import { Router } from "express";
import {
  createSession,
  findUserByUsername,
  generateRequestRef,
  hashCode,
  pruneExpiredSessions,
  requireAuth,
  verifyCode,
} from "../auth.js";
import { query } from "../db.js";
import { notifyAccessRequest } from "../discord.js";
import { asyncHandler, sendError, sendOk } from "../http.js";
import type { AuthedRequest } from "../auth.js";
import type { AccessRequestRow } from "../types.js";
import { isValidCode, isValidUsername, validateRequestAccess } from "../validation.js";

export const authRouter = Router();

// Connexion : verifie le code contre le hachage bcrypt, puis cree une session.
authRouter.post(
  "/login",
  asyncHandler(async (req, res) => {
    const { username, code } = req.body as Record<string, unknown>;
    if (!isValidUsername(username) || !isValidCode(code)) {
      sendError(res, 400, "Identifiants invalides.");
      return;
    }
    const user = await findUserByUsername(username as string);
    if (!user || !(await verifyCode(code as string, user.codeHash))) {
      sendError(res, 401, "Identifiants incorrects ou compte non encore validé.");
      return;
    }
    const token = await createSession(user.id);
    void pruneExpiredSessions();
    sendOk(res, { token, username: user.username, isAdmin: user.isAdmin === 1 });
  }),
);

// Demande d'acces : enregistre la demande et renvoie sa reference.
authRouter.post(
  "/request-access",
  asyncHandler(async (req, res) => {
    const problem = validateRequestAccess(req.body);
    if (problem) {
      sendError(res, 400, problem);
      return;
    }
    const { fullname, email, username, reason } = req.body as Record<string, string>;
    const wanted = username.toLowerCase();
    const existing = await findUserByUsername(wanted);
    if (existing) {
      sendError(res, 400, "Ce nom d'utilisateur est deja pris.");
      return;
    }
    const pending = await query<AccessRequestRow[]>(
      "SELECT id FROM access_requests WHERE username = ? AND status = 'pending'",
      [wanted],
    );
    if (pending.length > 0) {
      sendError(res, 400, "Une demande est deja en attente pour ce nom d'utilisateur.");
      return;
    }
    const ref = generateRequestRef();
    await query(
      "INSERT INTO access_requests (ref, fullname, email, username, reason) VALUES (?, ?, ?, ?, ?)",
      [ref, fullname.trim(), email.trim(), wanted, reason.trim()],
    );
    // Notification Discord, non bloquante : un echec n'empeche pas la reponse.
    await notifyAccessRequest(process.env.DISCORD_WEBHOOK_URL, {
      ref,
      fullname: fullname.trim(),
      email: email.trim(),
      username: wanted,
      reason: reason.trim(),
      date: new Date().toISOString(),
    });
    sendOk(res, { ref });
  }),
);

// Changement de code : verifie l'ancien code, puis remplace son hachage.
authRouter.post(
  "/change-code",
  requireAuth,
  asyncHandler(async (req: AuthedRequest, res) => {
    const { oldCode, newCode } = req.body as Record<string, unknown>;
    if (!isValidCode(oldCode) || !isValidCode(newCode)) {
      sendError(res, 400, "Les codes doivent faire 6 chiffres.");
      return;
    }
    const user = await findUserByUsername(req.user!.username);
    if (!user || !(await verifyCode(oldCode as string, user.codeHash))) {
      sendError(res, 401, "Ancien code incorrect.");
      return;
    }
    await query("UPDATE users SET code_hash = ? WHERE id = ?", [
      await hashCode(newCode as string),
      req.user!.id,
    ]);
    // Les autres sessions sont invalidees, la session courante reste valide.
    await query("DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?", [
      req.user!.id,
      req.tokenHash!,
    ]);
    sendOk(res);
  }),
);

// Suppression du compte : l'utilisateur et toutes ses donnees sont effaces.
authRouter.delete(
  "/account",
  requireAuth,
  asyncHandler(async (req: AuthedRequest, res) => {
    await query("DELETE FROM users WHERE id = ?", [req.user!.id]);
    sendOk(res);
  }),
);

// Deconnexion : supprime la session courante.
authRouter.post(
  "/logout",
  requireAuth,
  asyncHandler(async (req: AuthedRequest, res) => {
    await query("DELETE FROM sessions WHERE token_hash = ?", [req.tokenHash!]);
    sendOk(res);
  }),
);
