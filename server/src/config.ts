// Chemin de base sous lequel l'API est montee (reverse proxy).
// "" : racine. "/parcours" : toutes les routes vivent sous /parcours/api/...
export function normalizeBasePath(value: string | undefined): string {
  if (!value) return "";
  const trimmed = value.trim();
  if (trimmed === "" || trimmed === "/") return "";
  const withoutTrailingSlash = trimmed.replace(/\/+$/, "");
  return withoutTrailingSlash.startsWith("/") ? withoutTrailingSlash : `/${withoutTrailingSlash}`;
}
