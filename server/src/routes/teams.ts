import { Router } from "express";
import type { OkPacket } from "mysql2";
import { requireAuth } from "../auth.js";
import type { AuthedRequest } from "../auth.js";
import { getPool, query } from "../db.js";
import { asyncHandler, sendError, sendOk } from "../http.js";
import type { OwnerRow, PlayerRow, TeamRow } from "../types.js";
import { parseUuidParam, validateTeam } from "../validation.js";

export const teamsRouter = Router();

interface TeamWithPlayers {
  id: string;
  name: string;
  playerIds: string[];
}

// Liste les equipes avec les identifiants de leurs joueurs, dans l'ordre enregistre.
teamsRouter.get(
  "/",
  requireAuth,
  asyncHandler(async (req: AuthedRequest, res) => {
    const rows = await query<(TeamRow & { playerId: string | null })[]>(
      `SELECT t.id, t.name, tp.player_id AS playerId
         FROM teams t
         LEFT JOIN team_players tp ON tp.team_id = t.id
        WHERE t.owner_user_id = ?
        ORDER BY t.created_at ASC, tp.position ASC`,
      [req.user!.id],
    );
    const byId = new Map<string, TeamWithPlayers>();
    for (const row of rows) {
      let team = byId.get(row.id);
      if (!team) {
        team = { id: row.id, name: row.name, playerIds: [] };
        byId.set(row.id, team);
      }
      if (row.playerId !== null) team.playerIds.push(row.playerId);
    }
    sendOk(res, { teams: [...byId.values()] });
  }),
);

// Cree ou met a jour une equipe et ses liens vers les joueurs (ids verifies,
// transaction). L'id est l'UUID stable du client, conserve tel quel.
teamsRouter.post(
  "/",
  requireAuth,
  asyncHandler(async (req: AuthedRequest, res) => {
    const problem = validateTeam(req.body);
    if (problem) {
      sendError(res, 400, problem);
      return;
    }
    const { id, name, playerIds } = req.body as {
      id: string;
      name: string;
      playerIds: string[];
    };
    const ids = [...new Set(playerIds)];
    if (ids.length > 0) {
      const owned = await query<PlayerRow[]>(
        `SELECT id FROM players WHERE owner_user_id = ? AND id IN (${ids.map(() => "?").join(",")})`,
        [req.user!.id, ...ids],
      );
      if (owned.length !== ids.length) {
        sendError(res, 400, "Un ou plusieurs joueurs sont introuvables.");
        return;
      }
    }
    // Un UUID deja pris par un autre utilisateur est refuse, jamais ecrase.
    const existing = await query<OwnerRow[]>("SELECT owner_user_id FROM teams WHERE id = ?", [id]);
    if (existing.length > 0 && existing[0].owner_user_id !== req.user!.id) {
      sendError(res, 409, "Identifiant deja utilise par un autre utilisateur.");
      return;
    }
    const conn = await getPool().getConnection();
    try {
      await conn.beginTransaction();
      await conn.execute<OkPacket>(
        `INSERT INTO teams (id, owner_user_id, name) VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE name = VALUES(name)`,
        [id, req.user!.id, name.trim()],
      );
      await conn.execute("DELETE FROM team_players WHERE team_id = ?", [id]);
      for (let i = 0; i < ids.length; i++) {
        await conn.execute(
          "INSERT INTO team_players (team_id, player_id, position) VALUES (?, ?, ?)",
          [id, ids[i], i],
        );
      }
      await conn.commit();
      sendOk(res, { id });
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }),
);

teamsRouter.delete(
  "/:id",
  requireAuth,
  asyncHandler(async (req: AuthedRequest, res) => {
    const id = parseUuidParam(req.params.id);
    if (id === null) {
      sendError(res, 400, "Identifiant d'equipe invalide.");
      return;
    }
    const result = await query<OkPacket>("DELETE FROM teams WHERE id = ? AND owner_user_id = ?", [
      id,
      req.user!.id,
    ]);
    if (result.affectedRows === 0) {
      sendError(res, 404, "Equipe introuvable.");
      return;
    }
    sendOk(res);
  }),
);
