import { describe, expect, it } from "vitest";
import { normalizeBasePath } from "../src/config.js";

describe("normalizeBasePath", () => {
  it("renvoie '' sans valeur, avec '/' ou avec des espaces", () => {
    expect(normalizeBasePath(undefined)).toBe("");
    expect(normalizeBasePath("")).toBe("");
    expect(normalizeBasePath("   ")).toBe("");
    expect(normalizeBasePath("/")).toBe("");
  });

  it("garde le chemin tel quel quand il commence par /", () => {
    expect(normalizeBasePath("/parcours")).toBe("/parcours");
  });

  it("ajoute le / initial manquant", () => {
    expect(normalizeBasePath("parcours")).toBe("/parcours");
  });

  it("retire les / finaux et les espaces autour", () => {
    expect(normalizeBasePath("/parcours/")).toBe("/parcours");
    expect(normalizeBasePath("/parcours///")).toBe("/parcours");
    expect(normalizeBasePath("  /parcours/  ")).toBe("/parcours");
  });
});
