import crypto from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  generateCode,
  generateRequestRef,
  generateToken,
  hashCode,
  hashToken,
  sessionExpiry,
  verifyCode,
} from "../src/auth.js";

describe("generateCode", () => {
  it("renvoie 6 chiffres", () => {
    for (let i = 0; i < 20; i++) {
      expect(generateCode()).toMatch(/^\d{6}$/);
    }
  });

  it("ne renvoie pas toujours la meme valeur", () => {
    const codes = new Set(Array.from({ length: 20 }, () => generateCode()));
    expect(codes.size).toBeGreaterThan(1);
  });
});

describe("generateToken et hashToken", () => {
  it("renvoie 64 caracteres hexadecimaux (32 octets)", () => {
    expect(generateToken()).toMatch(/^[0-9a-f]{64}$/);
  });

  it("renvoie des tokens differents a chaque appel", () => {
    expect(generateToken()).not.toBe(generateToken());
  });

  it("hache en SHA-256, de facon deterministe", () => {
    const token = "abc123";
    expect(hashToken(token)).toBe(crypto.createHash("sha256").update(token).digest("hex"));
    expect(hashToken(token)).toBe(hashToken(token));
    expect(hashToken(token)).not.toBe(token);
  });
});

describe("generateRequestRef", () => {
  it("renvoie REQ- suivi d'un horodatage en base36 majuscules", () => {
    const ref = generateRequestRef(1_700_000_000_000);
    expect(ref).toBe(`REQ-${(1_700_000_000_000).toString(36).toUpperCase()}`);
    expect(ref).toMatch(/^REQ-[0-9A-Z]+$/);
  });
});

describe("sessionExpiry", () => {
  it("expire 30 jours apres la creation", () => {
    const now = new Date("2026-12-28T10:00:00.000Z");
    expect(sessionExpiry(now).toISOString()).toBe("2027-01-27T10:00:00.000Z");
  });
});

describe("hashCode et verifyCode", () => {
  it("verifie le code d'origine et refuse les autres", async () => {
    const hash = await hashCode("123456");
    expect(hash).not.toBe("123456");
    expect(await verifyCode("123456", hash)).toBe(true);
    expect(await verifyCode("654321", hash)).toBe(false);
  });

  it("hache deux fois le meme code differemment (sel aleatoire)", async () => {
    expect(await hashCode("123456")).not.toBe(await hashCode("123456"));
  });
});
