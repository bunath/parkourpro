// Validation des entrees. Fonctions pures, sans acces a la base.

// Nom d'utilisateur : 3 a 32 caracteres, lettres, chiffres, tirets et soulignes.
export function isValidUsername(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[a-z0-9][a-z0-9_-]{2,31}$/.test(value.toLowerCase()) &&
    value.length >= 3 &&
    value.length <= 32
  );
}

// Code secret : exactement 6 chiffres.
export function isValidCode(value: unknown): value is string {
  return typeof value === "string" && /^\d{6}$/.test(value);
}

// Adresse e-mail : forme simple, sans espaces.
export function isValidEmail(value: unknown): value is string {
  return typeof value === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

// Identifiant stable du client : UUID (crypto.randomUUID), 36 caracteres.
export function isValidUuid(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
  );
}

// Chaine non vide, sans espaces superflus aux extremites.
export function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

// Renvoie le premier probleme trouve, ou null si tout est valide.
export function validateRequestAccess(body: unknown): string | null {
  if (typeof body !== "object" || body === null) return "Corps de requete invalide.";
  const { fullname, email, username, reason } = body as Record<string, unknown>;
  if (!isNonEmptyString(fullname)) return "Nom complet requis.";
  if (!isValidEmail(email)) return "Adresse e-mail valide requise.";
  if (!isValidUsername(username)) return "Nom d'utilisateur invalide.";
  if (!isNonEmptyString(reason)) return "Motif requis.";
  return null;
}

export function validatePlayer(body: unknown): string | null {
  if (typeof body !== "object" || body === null) return "Corps de requete invalide.";
  const { id, name, pseudo } = body as Record<string, unknown>;
  if (!isValidUuid(id)) return "Identifiant de joueur invalide.";
  if (!isNonEmptyString(name)) return "Nom du joueur requis.";
  if (pseudo !== undefined && typeof pseudo !== "string") return "Pseudo invalide.";
  return null;
}

export function validateTeam(body: unknown): string | null {
  if (typeof body !== "object" || body === null) return "Corps de requete invalide.";
  const { id, name, playerIds } = body as Record<string, unknown>;
  if (!isValidUuid(id)) return "Identifiant d'equipe invalide.";
  if (!isNonEmptyString(name)) return "Nom de l'equipe requis.";
  if (!Array.isArray(playerIds)) return "Liste de joueurs requise.";
  if (playerIds.some((playerId) => !isValidUuid(playerId))) {
    return "Identifiants de joueurs invalides.";
  }
  return null;
}

// Document de competition complet (chase ou speedrun). Le champ name est
// obligatoire, le reste est conserve tel quel dans le JSON stocke en base.
export function validateCompetition(body: unknown): string | null {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return "Corps de requete invalide.";
  }
  const { id, name, date, results } = body as Record<string, unknown>;
  if (!isValidUuid(id)) return "Identifiant de competition invalide.";
  if (!isNonEmptyString(name)) return "Nom de la competition requis.";
  if (date !== undefined && typeof date !== "string") return "Date invalide.";
  if (results !== undefined && !Array.isArray(results)) return "Resultats invalides.";
  return null;
}

// Id numerique d'URL, strictement positif (demandes d'acces).
export function parseIdParam(value: string): number | null {
  if (!/^\d+$/.test(value)) return null;
  const id = Number(value);
  return id > 0 ? id : null;
}

// UUID d'URL (joueurs, equipes, competitions).
export function parseUuidParam(value: string): string | null {
  return isValidUuid(value) ? value : null;
}
