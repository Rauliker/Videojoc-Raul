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
    await expect(db.listFinishedMatches("player-1", "")).rejects.toThrow("Configura Supabase");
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
  it("stores the joining player's id when claiming a match", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("VITE_SUPABASE_ANON_KEY", "test-key");
    vi.resetModules();
    db = await import("./supabase.js");
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify([{ id: "match-1" }]), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await db.claimMatch("match-1", { status: "playing" }, "token", "player-2");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      status: "playing", state: { status: "playing" }, player2_id: "player-2"
    });
  });
  it("loads finished matches for a participant", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("VITE_SUPABASE_ANON_KEY", "test-key");
    vi.resetModules();
    db = await import("./supabase.js");
    const fetchMock = vi.fn().mockResolvedValue(new Response("[]", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await db.listFinishedMatches("player-1", "token");
    const requestUrl = decodeURIComponent(fetchMock.mock.calls[0][0]);
    expect(requestUrl).toContain("status=eq.finished");
    expect(requestUrl).toContain("player1_id.eq.player-1");
    expect(requestUrl).toContain("player2_id.eq.player-1");
  });
  it("subscribes to match-table changes without an SDK", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("VITE_SUPABASE_ANON_KEY", "test-key");
    vi.resetModules();
    db = await import("./supabase.js");
    class FakeWebSocket {
      static OPEN = 1;
      static CLOSING = 2;
      static instances = [];
      constructor(url) {
        this.url = url;
        this.readyState = 0;
        this.listeners = {};
        this.sent = [];
        FakeWebSocket.instances.push(this);
      }
      addEventListener(type, callback) {
        this.listeners[type] = callback;
      }
      send(data) {
        this.sent.push(JSON.parse(data));
      }
      emit(type, data) {
        this.listeners[type]?.(data);
      }
      close() {
        this.readyState = 3;
        this.emit("close");
      }
    }
    vi.stubGlobal("WebSocket", FakeWebSocket);
    const onChange = vi.fn();
    const onSubscribed = vi.fn();
    const subscription = db.subscribeToLobby(onChange, onSubscribed, "token");
    const socket = FakeWebSocket.instances[0];
    socket.emit("open");
    const join = socket.sent[0];
    expect(join.topic).toBe("realtime:public:matches");
    expect(join.payload.config.postgres_changes).toEqual([{ event: "*", schema: "public", table: "matches" }]);
    socket.emit("message", { data: JSON.stringify({ event: "phx_reply", ref: "1", payload: { status: "ok" } }) });
    socket.emit("message", { data: JSON.stringify({ event: "postgres_changes", payload: { data: { type: "INSERT" } } }) });
    expect(onSubscribed).toHaveBeenCalledOnce();
    expect(onChange).toHaveBeenCalledWith({ type: "INSERT" });
    subscription.close();
  });
  it("finishes only matches in the expected status and supports page-exit requests", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("VITE_SUPABASE_ANON_KEY", "test-key");
    vi.resetModules();
    db = await import("./supabase.js");
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify([{ id: "match-1" }]), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(db.finishMatch("match-1", {
      status: "finished", finished_at: 1700000000000, finish_reason: "player_left", left_player: 2
    }, "token", {
      expectedStatus: "playing",
      keepalive: true
    })).resolves.toBe(true);
    expect(fetchMock.mock.calls[0][0]).toContain("status=eq.playing");
    expect(fetchMock.mock.calls[0][1].keepalive).toBe(true);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toMatchObject({
      finish_reason: "player_left",
      left_player: 2,
      finished_at: "2023-11-14T22:13:20.000Z"
    });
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
