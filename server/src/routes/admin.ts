import { Router } from "express";
import type { OkPacket } from "mysql2";
import { generateCode, hashCode, requireAdmin } from "../auth.js";
import { query } from "../db.js";
import { asyncHandler, sendError, sendOk } from "../http.js";
import type { AccessRequestRow } from "../types.js";
import { parseIdParam } from "../validation.js";

export const adminRouter = Router();

// Liste des demandes d'acces, les plus recentes d'abord.
adminRouter.get(
  "/requests",
  requireAdmin,
  asyncHandler(async (_req, res) => {
    const rows = await query<AccessRequestRow[]>(
      `SELECT id, ref, fullname, email, username, reason, status,
              created_at AS createdAt
         FROM access_requests
        ORDER BY created_at DESC`,
    );
    sendOk(res, {
      requests: rows.map((r) => ({
        id: r.id,
        ref: r.ref,
        fullname: r.fullname,
        email: r.email,
        username: r.username,
        reason: r.reason,
        date: new Date(r.createdAt).toISOString(),
        status: r.status,
      })),
    });
  }),
);

// Approbation : cree le compte avec un code genere cote serveur.
// Le code n'est renvoye qu'ici, une seule fois : le client admin le
// communique manuellement au demandeur (voir README, question ouverte).
adminRouter.post(
  "/requests/:id/approve",
  requireAdmin,
  asyncHandler(async (req, res) => {
    const id = parseIdParam(req.params.id);
    if (id === null) {
      sendError(res, 400, "Identifiant de demande invalide.");
      return;
    }
    const rows = await query<AccessRequestRow[]>(
      "SELECT id, fullname, email, username, status FROM access_requests WHERE id = ?",
      [id],
    );
    const request = rows[0];
    if (!request) {
      sendError(res, 404, "Demande introuvable.");
      return;
    }
    if (request.status !== "pending") {
      sendError(res, 400, "Cette demande a deja ete traitee.");
      return;
    }
    const taken = await query<AccessRequestRow[]>("SELECT id FROM users WHERE username = ?", [
      request.username,
    ]);
    if (taken.length > 0) {
      sendError(res, 400, "Ce nom d'utilisateur est deja pris.");
      return;
    }
    const code = generateCode();
    await query<OkPacket>("INSERT INTO users (username, code_hash, is_admin) VALUES (?, ?, 0)", [
      request.username,
      await hashCode(code),
    ]);
    await query("UPDATE access_requests SET status = 'approved' WHERE id = ?", [id]);
    sendOk(res, { username: request.username, email: request.email, code });
  }),
);

// Refus d'une demande en attente.
adminRouter.post(
  "/requests/:id/reject",
  requireAdmin,
  asyncHandler(async (req, res) => {
    const id = parseIdParam(req.params.id);
    if (id === null) {
      sendError(res, 400, "Identifiant de demande invalide.");
      return;
    }
    const result = await query<OkPacket>(
      "UPDATE access_requests SET status = 'rejected' WHERE id = ? AND status = 'pending'",
      [id],
    );
    if (result.affectedRows === 0) {
      sendError(res, 404, "Demande introuvable ou deja traitee.");
      return;
    }
    sendOk(res);
  }),
);
