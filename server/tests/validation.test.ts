import { describe, expect, it } from "vitest";
import {
  isValidCode,
  isValidEmail,
  isValidUsername,
  isValidUuid,
  parseIdParam,
  parseUuidParam,
  validateCompetition,
  validatePlayer,
  validateRequestAccess,
  validateTeam,
} from "../src/validation.js";

const UUID_1 = "11111111-1111-4111-8111-111111111111";
const UUID_2 = "22222222-2222-4222-8222-222222222222";

describe("isValidUsername", () => {
  it("accepte les noms valides", () => {
    expect(isValidUsername("nath")).toBe(true);
    expect(isValidUsername("nath_92")).toBe(true);
    expect(isValidUsername("Nath-92")).toBe(true);
  });

  it("refuse les noms trop courts, trop longs ou avec caracteres interdits", () => {
    expect(isValidUsername("ab")).toBe(false);
    expect(isValidUsername("a".repeat(33))).toBe(false);
    expect(isValidUsername("nath@92")).toBe(false);
    expect(isValidUsername("nath 92")).toBe(false);
    expect(isValidUsername("")).toBe(false);
    expect(isValidUsername(42)).toBe(false);
    expect(isValidUsername(null)).toBe(false);
  });
});

describe("isValidCode", () => {
  it("accepte exactement 6 chiffres", () => {
    expect(isValidCode("123456")).toBe(true);
    expect(isValidCode("000000")).toBe(true);
  });

  it("refuse le reste", () => {
    expect(isValidCode("12345")).toBe(false);
    expect(isValidCode("1234567")).toBe(false);
    expect(isValidCode("12345a")).toBe(false);
    expect(isValidCode(123456)).toBe(false);
  });
});

describe("isValidEmail", () => {
  it("accepte une adresse simple", () => {
    expect(isValidEmail("nath@example.fr")).toBe(true);
  });

  it("refuse les adresses mal formees", () => {
    expect(isValidEmail("nath@example")).toBe(false);
    expect(isValidEmail("nath example.fr")).toBe(false);
    expect(isValidEmail("")).toBe(false);
  });
});

describe("validateRequestAccess", () => {
  const valid = {
    fullname: "Nathanael B",
    email: "nath@example.fr",
    username: "nath",
    reason: "Organiser des competitions.",
  };

  it("accepte une demande complete", () => {
    expect(validateRequestAccess(valid)).toBeNull();
  });

  it("signale chaque champ manquant ou invalide", () => {
    expect(validateRequestAccess({ ...valid, fullname: "  " })).toBe("Nom complet requis.");
    expect(validateRequestAccess({ ...valid, email: "pas-un-mail" })).toBe(
      "Adresse e-mail valide requise.",
    );
    expect(validateRequestAccess({ ...valid, username: "a" })).toBe("Nom d'utilisateur invalide.");
    expect(validateRequestAccess({ ...valid, reason: "" })).toBe("Motif requis.");
    expect(validateRequestAccess(null)).toBe("Corps de requete invalide.");
  });
});

describe("isValidUuid", () => {
  it("accepte les UUID", () => {
    expect(isValidUuid(UUID_1)).toBe(true);
    expect(isValidUuid("AAAAAAAA-AAAA-4AAA-8AAA-AAAAAAAAAAAA")).toBe(true);
  });

  it("refuse le reste", () => {
    expect(isValidUuid("42")).toBe(false);
    expect(isValidUuid("11111111-1111-4111-8111-11111111111")).toBe(false);
    expect(isValidUuid("11111111_1111_4111_8111_111111111111")).toBe(false);
    expect(isValidUuid(42)).toBe(false);
    expect(isValidUuid(null)).toBe(false);
  });
});

describe("validatePlayer", () => {
  it("accepte un joueur avec ou sans pseudo", () => {
    expect(validatePlayer({ id: UUID_1, name: "Léa", pseudo: "lea" })).toBeNull();
    expect(validatePlayer({ id: UUID_1, name: "Léa" })).toBeNull();
  });

  it("refuse un nom vide, un pseudo non textuel et un id invalide", () => {
    expect(validatePlayer({ id: UUID_1, name: "   " })).toBe("Nom du joueur requis.");
    expect(validatePlayer({ id: UUID_1, name: "Léa", pseudo: 42 })).toBe("Pseudo invalide.");
    expect(validatePlayer({ name: "Léa" })).toBe("Identifiant de joueur invalide.");
    expect(validatePlayer({ id: "42", name: "Léa" })).toBe("Identifiant de joueur invalide.");
  });
});

describe("validateTeam", () => {
  it("accepte une equipe avec une liste d'identifiants", () => {
    expect(validateTeam({ id: UUID_1, name: "Rouges", playerIds: [UUID_1, UUID_2] })).toBeNull();
    expect(validateTeam({ id: UUID_1, name: "Rouges", playerIds: [] })).toBeNull();
  });

  it("refuse un nom vide, une liste absente ou mal typee et un id invalide", () => {
    expect(validateTeam({ id: UUID_1, name: "", playerIds: [] })).toBe("Nom de l'equipe requis.");
    expect(validateTeam({ id: UUID_1, name: "Rouges" })).toBe("Liste de joueurs requise.");
    expect(validateTeam({ id: UUID_1, name: "Rouges", playerIds: [{}] })).toBe(
      "Identifiants de joueurs invalides.",
    );
    expect(validateTeam({ id: UUID_1, name: "Rouges", playerIds: ["42"] })).toBe(
      "Identifiants de joueurs invalides.",
    );
    expect(validateTeam({ name: "Rouges", playerIds: [] })).toBe("Identifiant d'equipe invalide.");
  });
});

describe("validateCompetition", () => {
  it("accepte un document complet", () => {
    expect(
      validateCompetition({ id: UUID_1, name: "Finale", date: "28/12/2026", results: [] }),
    ).toBeNull();
  });

  it("refuse un document sans nom, mal forme ou sans id", () => {
    expect(validateCompetition({ id: UUID_1, date: "28/12/2026" })).toBe(
      "Nom de la competition requis.",
    );
    expect(validateCompetition({ id: UUID_1, name: "Finale", results: {} })).toBe(
      "Resultats invalides.",
    );
    expect(validateCompetition({ name: "Finale" })).toBe("Identifiant de competition invalide.");
    expect(validateCompetition([])).toBe("Corps de requete invalide.");
  });
});

describe("parseIdParam", () => {
  it("accepte les entiers strictement positifs", () => {
    expect(parseIdParam("1")).toBe(1);
    expect(parseIdParam("42")).toBe(42);
  });

  it("refuse le reste", () => {
    expect(parseIdParam("0")).toBeNull();
    expect(parseIdParam("-3")).toBeNull();
    expect(parseIdParam("abc")).toBeNull();
    expect(parseIdParam("1.5")).toBeNull();
  });
});

describe("parseUuidParam", () => {
  it("accepte les UUID", () => {
    expect(parseUuidParam(UUID_1)).toBe(UUID_1);
  });

  it("refuse le reste", () => {
    expect(parseUuidParam("42")).toBeNull();
    expect(parseUuidParam("abc")).toBeNull();
    expect(parseUuidParam("")).toBeNull();
  });
});
