import { Router } from "express";
import type { OkPacket } from "mysql2";
import { requireAuth } from "../auth.js";
import type { AuthedRequest } from "../auth.js";
import { query } from "../db.js";
import { asyncHandler, sendError, sendOk } from "../http.js";
import type { OwnerRow, PlayerRow } from "../types.js";
import { parseUuidParam, validatePlayer } from "../validation.js";

export const playersRouter = Router();

playersRouter.get(
  "/",
  requireAuth,
  asyncHandler(async (req: AuthedRequest, res) => {
    const rows = await query<PlayerRow[]>(
      "SELECT id, name, pseudo FROM players WHERE owner_user_id = ? ORDER BY created_at ASC",
      [req.user!.id],
    );
    sendOk(res, {
      players: rows.map((p) => ({ id: p.id, name: p.name, pseudo: p.pseudo })),
    });
  }),
);

// Cree ou met a jour un joueur : l'id est l'UUID stable du client, conserve
// tel quel. Un UUID deja pris par un autre utilisateur est refuse, jamais ecrase.
playersRouter.post(
  "/",
  requireAuth,
  asyncHandler(async (req: AuthedRequest, res) => {
    const problem = validatePlayer(req.body);
    if (problem) {
      sendError(res, 400, problem);
      return;
    }
    const { id, name, pseudo } = req.body as { id: string; name: string; pseudo?: string };
    const existing = await query<OwnerRow[]>("SELECT owner_user_id FROM players WHERE id = ?", [
      id,
    ]);
    if (existing.length > 0 && existing[0].owner_user_id !== req.user!.id) {
      sendError(res, 409, "Identifiant deja utilise par un autre utilisateur.");
      return;
    }
    await query<OkPacket>(
      `INSERT INTO players (id, owner_user_id, name, pseudo) VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE name = VALUES(name), pseudo = VALUES(pseudo)`,
      [id, req.user!.id, name.trim(), (pseudo ?? "").trim()],
    );
    sendOk(res, { id });
  }),
);

playersRouter.delete(
  "/:id",
  requireAuth,
  asyncHandler(async (req: AuthedRequest, res) => {
    const id = parseUuidParam(req.params.id);
    if (id === null) {
      sendError(res, 400, "Identifiant de joueur invalide.");
      return;
    }
    const result = await query<OkPacket>("DELETE FROM players WHERE id = ? AND owner_user_id = ?", [
      id,
      req.user!.id,
    ]);
    if (result.affectedRows === 0) {
      sendError(res, 404, "Joueur introuvable.");
      return;
    }
    sendOk(res);
  }),
);
