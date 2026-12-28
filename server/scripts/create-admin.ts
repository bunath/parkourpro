// Cree le premier compte admin, indispensable car le circuit d'approbation
// exige deja un admin. Usage : pnpm create-admin -- <username> <code>
// Si l'utilisateur existe deja, son code est remplace et il devient admin.
import "dotenv/config";
import { hashCode } from "../src/auth.js";
import { closePool, query } from "../src/db.js";
import { isValidCode, isValidUsername } from "../src/validation.js";

async function main(): Promise<void> {
  const [username, code] = process.argv.slice(2);
  if (!isValidUsername(username) || !isValidCode(code)) {
    console.error("Usage : pnpm create-admin -- <username> <code>");
    console.error("Le nom fait 3 a 32 caracteres (lettres, chiffres, - et _).");
    console.error("Le code fait exactement 6 chiffres.");
    process.exit(1);
  }
  const wanted = username.toLowerCase();
  const codeHash = await hashCode(code);
  await query(
    `INSERT INTO users (username, code_hash, is_admin) VALUES (?, ?, 1)
     ON DUPLICATE KEY UPDATE code_hash = VALUES(code_hash), is_admin = 1`,
    [wanted, codeHash],
  );
  console.log(`Compte admin @${wanted} pret.`);
}

main()
  .catch((err: unknown) => {
    console.error("Echec de la creation de l'admin :", err);
    process.exit(1);
  })
  .finally(() => {
    void closePool();
  });
