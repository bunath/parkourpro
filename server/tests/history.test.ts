import { describe, expect, it } from "vitest";
import { historyRowToDocument } from "../src/routes/history.js";

const UUID_1 = "11111111-1111-4111-8111-111111111111";

describe("historyRowToDocument", () => {
  it("conserve l'UUID de la ligne comme id du document", () => {
    const document = historyRowToDocument({
      id: UUID_1,
      name: "Finale",
      date: "28/12/2026",
      data: JSON.stringify({ id: UUID_1, name: "Finale", winner: null }),
    });
    expect(document.id).toBe(UUID_1);
    expect(document.name).toBe("Finale");
    expect(document.winner).toBeNull();
  });

  it("accepte les donnees deja parsees par mysql2", () => {
    const document = historyRowToDocument({
      id: UUID_1,
      name: "Finale",
      date: "28/12/2026",
      data: { id: UUID_1, name: "Finale", winner: null },
    });
    expect(document.id).toBe(UUID_1);
  });
});
