import { Router } from "express";
import type { OkPacket } from "mysql2";
import { requireAuth } from "../auth.js";
import type { AuthedRequest } from "../auth.js";
import { query } from "../db.js";
import { asyncHandler, sendError, sendOk } from "../http.js";
import type { HistoryRow, OwnerRow } from "../types.js";
import { parseUuidParam, validateCompetition } from "../validation.js";

// Convertit une ligne de base en document de competition complet.
// mysql2 parse deja les colonnes JSON : les deux formes sont acceptees.
// La signature prend une forme simple (pas RowDataPacket) pour rester
// testable sans base.
export function historyRowToDocument(row: {
  id: string;
  name: string;
  date: string;
  data: string | Record<string, unknown>;
}): Record<string, unknown> {
  const data =
    typeof row.data === "string"
      ? (JSON.parse(row.data) as Record<string, unknown>)
      : (row.data as Record<string, unknown>);
  return { ...data, id: row.id, name: row.name, date: row.date };
}

export function makeHistoryRouter(table: "chase_history" | "speed_history"): Router {
  const router = Router();

  router.get(
    "/",
    requireAuth,
    asyncHandler(async (req: AuthedRequest, res) => {
      const rows = await query<HistoryRow[]>(
        `SELECT id, name, date, data FROM ${table}
          WHERE owner_user_id = ? ORDER BY created_at DESC`,
        [req.user!.id],
      );
      sendOk(res, { history: rows.map(historyRowToDocument) });
    }),
  );

  // Enregistre la competition complete (document JSON, voir ANALYSE §2.3/§2.4).
  // Creation ou mise a jour : l'id est l'UUID stable du client, conserve
  // tel quel. Un UUID deja pris par un autre utilisateur est refuse.
  router.post(
    "/",
    requireAuth,
    asyncHandler(async (req: AuthedRequest, res) => {
      const problem = validateCompetition(req.body);
      if (problem) {
        sendError(res, 400, problem);
        return;
      }
      const body = req.body as Record<string, unknown>;
      const id = body.id as string;
      const name = (body.name as string).trim();
      const date = typeof body.date === "string" ? body.date : "";
      const existing = await query<OwnerRow[]>(`SELECT owner_user_id FROM ${table} WHERE id = ?`, [
        id,
      ]);
      if (existing.length > 0 && existing[0].owner_user_id !== req.user!.id) {
        sendError(res, 409, "Identifiant deja utilise par un autre utilisateur.");
        return;
      }
      await query<OkPacket>(
        `INSERT INTO ${table} (id, owner_user_id, name, date, data) VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE name = VALUES(name), date = VALUES(date), data = VALUES(data)`,
        [id, req.user!.id, name, date, JSON.stringify(body)],
      );
      sendOk(res, { id });
    }),
  );

  router.delete(
    "/:id",
    requireAuth,
    asyncHandler(async (req: AuthedRequest, res) => {
      const id = parseUuidParam(req.params.id);
      if (id === null) {
        sendError(res, 400, "Identifiant de competition invalide.");
        return;
      }
      const result = await query<OkPacket>(
        `DELETE FROM ${table} WHERE id = ? AND owner_user_id = ?`,
        [id, req.user!.id],
      );
      if (result.affectedRows === 0) {
        sendError(res, 404, "Competition introuvable.");
        return;
      }
      sendOk(res);
    }),
  );

  return router;
}
