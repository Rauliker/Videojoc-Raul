import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

let db;
beforeEach(async () => {
  vi.stubEnv("VITE_SUPABASE_URL", "");
  vi.stubEnv("VITE_SUPABASE_ANON_KEY", "");
  vi.resetModules();
  db = await import("./supabase.js");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Supabase communication adapter", () => {
  it("reports missing configuration", () => {
    expect(db.isConfigured()).toBe(false);
  });
  it("fails clearly when auth is attempted without configuration", async () => {
    await expect(db.signIn("a@b.com", "secret")).rejects.toThrow("Configura Supabase");
    await expect(db.signUp("a@b.com", "secret")).rejects.toThrow("Configura Supabase");
  });
  it("rejects database calls without configuration", async () => {
    await expect(db.listWaitingMatches()).rejects.toThrow("Configura Supabase");
    await expect(db.createMatch({}, "")).rejects.toThrow("Configura Supabase");
    await expect(db.fetchMatch("id", "")).rejects.toThrow("Configura Supabase");
    await expect(db.updateMatch("id", {}, "")).rejects.toThrow("Configura Supabase");
    await expect(db.claimMatch("id", {}, "")).rejects.toThrow("Configura Supabase");
    await expect(db.finishMatch("id", {}, "")).rejects.toThrow("Configura Supabase");
  });
  it("claims a waiting match only once", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("VITE_SUPABASE_ANON_KEY", "test-key");
    vi.resetModules();
    db = await import("./supabase.js");
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify([{ id: "match-1" }]), { status: 200 }))
      .mockResolvedValueOnce(new Response("[]", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(db.claimMatch("match-1", { status: "playing" }, "token")).resolves.toBe(true);
    await expect(db.claimMatch("match-1", { status: "playing" }, "token")).resolves.toBe(false);
    expect(fetchMock.mock.calls[0][0]).toContain("status=eq.waiting");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ status: "playing", state: { status: "playing" } });
  });
  it("finishes only matches in the expected status and supports page-exit requests", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("VITE_SUPABASE_ANON_KEY", "test-key");
    vi.resetModules();
    db = await import("./supabase.js");
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify([{ id: "match-1" }]), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(db.finishMatch("match-1", { status: "finished" }, "token", {
      expectedStatus: "playing",
      keepalive: true
    })).resolves.toBe(true);
    expect(fetchMock.mock.calls[0][0]).toContain("status=eq.playing");
    expect(fetchMock.mock.calls[0][1].keepalive).toBe(true);
  });
  it("does not allow stale moves to overwrite a finished match", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("VITE_SUPABASE_ANON_KEY", "test-key");
    vi.resetModules();
    db = await import("./supabase.js");
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);

    await db.updateMatch("match-1", { state: { version: 3 } }, "token");
    expect(fetchMock.mock.calls[0][0]).toContain("status=eq.playing");
  });
});
