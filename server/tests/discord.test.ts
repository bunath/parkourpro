import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildAccessRequestMessage, notifyAccessRequest } from "../src/discord.js";
import type { AccessRequestNotification } from "../src/discord.js";

const request: AccessRequestNotification = {
  ref: "REQ-ABC123",
  fullname: "Nathanael B",
  email: "nath@example.fr",
  username: "nath",
  reason: "Organiser des competitions.",
  date: "2026-12-28T18:00:00.000Z",
};

describe("buildAccessRequestMessage", () => {
  it("contient ref, nom, e-mail, utilisateur, motif et date", () => {
    const payload = buildAccessRequestMessage(request);
    expect(payload.embeds).toHaveLength(1);
    const embed = payload.embeds[0];
    expect(embed.title).toContain("demande d'acces");
    expect(embed.timestamp).toBe(request.date);
    const byName = new Map(embed.fields.map((field) => [field.name, field.value]));
    expect(byName.get("Reference")).toBe("REQ-ABC123");
    expect(byName.get("Nom complet")).toBe("Nathanael B");
    expect(byName.get("E-mail")).toBe("nath@example.fr");
    expect(byName.get("Nom d'utilisateur souhaite")).toBe("nath");
    expect(byName.get("Motif")).toBe("Organiser des competitions.");
    expect(byName.get("Date")).toBe("2026-12-28T18:00:00.000Z");
  });
});

describe("notifyAccessRequest", () => {
  beforeEach(() => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("envoie le message au webhook et renvoie true", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 204 });
    vi.stubGlobal("fetch", fetchMock);
    await expect(
      notifyAccessRequest("https://discord.com/api/webhooks/xxx", request),
    ).resolves.toBe(true);
    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://discord.com/api/webhooks/xxx");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string)).toEqual(buildAccessRequestMessage(request));
  });

  it("renvoie false sans appeler fetch quand l'URL est absente", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await expect(notifyAccessRequest(undefined, request)).resolves.toBe(false);
    await expect(notifyAccessRequest("", request)).resolves.toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("renvoie false sans lever d'erreur quand l'envoi echoue", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("reseau indisponible")));
    await expect(
      notifyAccessRequest("https://discord.com/api/webhooks/xxx", request),
    ).resolves.toBe(false);
  });

  it("renvoie false quand Discord repond une erreur HTTP", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 404 }));
    await expect(
      notifyAccessRequest("https://discord.com/api/webhooks/xxx", request),
    ).resolves.toBe(false);
  });
});
