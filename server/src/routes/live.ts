import { Router } from "express";
import { findUserByUsername, requireAuth } from "../auth.js";
import type { AuthedRequest } from "../auth.js";
import { query } from "../db.js";
import { asyncHandler, sendError, sendOk } from "../http.js";
import type { RowDataPacket } from "mysql2";

export const liveRouter = Router();

interface LiveRow extends RowDataPacket {
  payload: string | Record<string, unknown>;
}

// Ecrit l'etat live de l'utilisateur connecte (ecrase l'etat precedent).
liveRouter.post(
  "/",
  requireAuth,
  asyncHandler(async (req: AuthedRequest, res) => {
    const { state } = req.body as Record<string, unknown>;
    if (state === undefined || state === null || typeof state !== "object") {
      sendError(res, 400, "Etat live invalide.");
      return;
    }
    await query(
      `INSERT INTO live_states (user_id, payload) VALUES (?, ?)
       ON DUPLICATE KEY UPDATE payload = VALUES(payload)`,
      [req.user!.id, JSON.stringify(state)],
    );
    sendOk(res);
  }),
);

// Lit l'etat live d'un utilisateur, sans authentification : la fenetre
// scores n'a pas de compte. Renvoie live: null quand il n'y a rien en cours.
liveRouter.get(
  "/:username",
  asyncHandler(async (req, res) => {
    const user = await findUserByUsername(req.params.username);
    if (!user) {
      sendOk(res, { live: null });
      return;
    }
    const rows = await query<LiveRow[]>("SELECT payload FROM live_states WHERE user_id = ?", [
      user.id,
    ]);
    const row = rows[0];
    if (!row) {
      sendOk(res, { live: null });
      return;
    }
    const live =
      typeof row.payload === "string"
        ? (JSON.parse(row.payload) as Record<string, unknown>)
        : row.payload;
    sendOk(res, { live });
  }),
);
