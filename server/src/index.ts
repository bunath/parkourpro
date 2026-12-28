import "dotenv/config";
import cors from "cors";
import express from "express";
import type { NextFunction, Request, Response } from "express";
import { closePool } from "./db.js";
import { normalizeBasePath } from "./config.js";
import { adminRouter } from "./routes/admin.js";
import { authRouter } from "./routes/auth.js";
import { chaseRouter } from "./routes/chase.js";
import { liveRouter } from "./routes/live.js";
import { playersRouter } from "./routes/players.js";
import { speedRouter } from "./routes/speed.js";
import { teamsRouter } from "./routes/teams.js";

const app = express();

// Origines autorisees, separees par des virgules dans ALLOWED_ORIGINS.
const allowedOrigins = (process.env.ALLOWED_ORIGINS ?? "tauri://localhost,http://localhost:1420")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      // Requetes sans Origin (curl, tests) : autorisees.
      if (!origin || allowedOrigins.includes(origin)) callback(null, true);
      else callback(new Error(`Origine non autorisee : ${origin}`));
    },
  }),
);
app.use(express.json({ limit: "5mb" }));

// Chemin de base sous lequel toutes les routes sont montees (BASE_PATH).
// Vide par defaut : l'API vit a la racine.
const basePath = normalizeBasePath(process.env.BASE_PATH);

// Sante du serveur, sans authentification.
app.get(`${basePath}/api/health`, (_req, res) => {
  res.json({ success: true });
});

app.use(`${basePath}/api/auth`, authRouter);
app.use(`${basePath}/api/admin`, adminRouter);
app.use(`${basePath}/api/players`, playersRouter);
app.use(`${basePath}/api/teams`, teamsRouter);
app.use(`${basePath}/api/chase`, chaseRouter);
app.use(`${basePath}/api/speed`, speedRouter);
app.use(`${basePath}/api/live`, liveRouter);

// Route inconnue.
app.use((_req, res) => {
  res.status(404).json({ success: false, error: "Route introuvable." });
});

// Erreurs : format unique { success: false, error }.
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  // Express reconnait un middleware d'erreur a ses 4 parametres : le
  // dernier est requis meme s'il n'est pas utilise ici.
  void _next;
  console.error(err);
  res.status(500).json({ success: false, error: "Erreur interne du serveur." });
});

const port = Number(process.env.PORT ?? 3001);
const server = app.listen(port, () => {
  console.log(
    `Parkour Pro server en ecoute sur le port ${port}${basePath ? ` (chemin de base : ${basePath})` : ""}`,
  );
});

// Arret propre : ferme le serveur HTTP puis le pool MariaDB.
function shutdown(signal: string): void {
  console.log(`Arret (${signal})...`);
  server.close(() => {
    void closePool().finally(() => process.exit(0));
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

export default app;
