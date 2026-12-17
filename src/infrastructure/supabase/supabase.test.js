import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

let db;
beforeEach(async () => {
  vi.stubEnv("VITE_SUPABASE_URL", "");
  vi.stubEnv("VITE_SUPABASE_ANON_KEY", "");
  vi.resetModules();
  db = await import("./index.js");
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Supabase communication adapter", () => {
  it("reports missing configuration", () => {
    expect(db.isConfigured()).toBe(false);
    db.subscribeToLobby(vi.fn(), vi.fn()).close();
    db.subscribeToMatch("match-id", vi.fn()).close();
  });
  it("fails clearly when auth is attempted without configuration", async () => {
    await expect(db.signIn("a@b.com", "secret")).rejects.toThrow("Configura Supabase");
    await expect(db.signUp("a@b.com", "secret")).rejects.toThrow("Configura Supabase");
    await expect(db.refreshSession("refresh-token")).rejects.toThrow("Configura Supabase");
    await expect(db.getCurrentUser("token")).rejects.toThrow("Configura Supabase");
  });
  it("refreshes a session and treats rejected refresh tokens as invalid", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("VITE_SUPABASE_ANON_KEY", "test-key");
    vi.resetModules();
    db = await import("./index.js");
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ access_token: "new-token" }), { status: 200 }))
      .mockResolvedValueOnce(new Response("{}", { status: 400 }))
      .mockResolvedValueOnce(new Response("{}", { status: 401 }))
      .mockResolvedValueOnce(new Response("{}", { status: 403 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ msg: "refresh msg" }), { status: 500 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ message: "refresh message" }), { status: 500 }))
      .mockResolvedValueOnce(new Response("{}", { status: 500 }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(db.refreshSession("old-refresh-token")).resolves.toEqual({ access_token: "new-token" });
    await expect(db.refreshSession("revoked-refresh-token")).resolves.toBeNull();
    await expect(db.refreshSession("unauthorized-refresh-token")).resolves.toBeNull();
    await expect(db.refreshSession("forbidden-refresh-token")).resolves.toBeNull();
    await expect(db.refreshSession("failed-refresh-token")).rejects.toThrow("refresh msg");
    await expect(db.refreshSession("failed-refresh-token")).rejects.toThrow("refresh message");
    await expect(db.refreshSession("failed-refresh-token")).rejects.toThrow("Supabase Auth error 500");
    expect(fetchMock.mock.calls[0][0]).toContain("/auth/v1/token?grant_type=refresh_token");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ refresh_token: "old-refresh-token" });
  });
  it("checks whether a stored access token still belongs to a valid user", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("VITE_SUPABASE_ANON_KEY", "test-key");
    vi.resetModules();
    db = await import("./index.js");
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: "user-1" }), { status: 200 }))
      .mockResolvedValueOnce(new Response("{}", { status: 401 }))
      .mockResolvedValueOnce(new Response("{}", { status: 403 }))
      .mockResolvedValueOnce(new Response("user endpoint failure", { status: 500 }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(db.getCurrentUser("valid-token")).resolves.toEqual({ id: "user-1" });
    await expect(db.getCurrentUser("expired-token")).resolves.toBeNull();
    await expect(db.getCurrentUser("revoked-token")).resolves.toBeNull();
    await expect(db.getCurrentUser("server-error-token")).rejects.toThrow("Supabase Auth error 500: user endpoint failure");
    expect(fetchMock.mock.calls[0][0]).toBe("https://example.supabase.co/auth/v1/user");
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe("Bearer valid-token");
  });
  it("uses the REST auth endpoints and surfaces provider error messages", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("VITE_SUPABASE_ANON_KEY", "test-key");
    vi.resetModules();
    db = await import("./index.js");
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ access_token: "signup-token" }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ access_token: "signin-token" }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ msg: "provider signup error" }), { status: 400 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ message: "provider signin error" }), { status: 400 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({}), { status: 400 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({}), { status: 400 }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(db.signUp("one@example.com", "secret")).resolves.toEqual({ access_token: "signup-token" });
    await expect(db.signIn("one@example.com", "secret")).resolves.toEqual({ access_token: "signin-token" });
    await expect(db.signUp("one@example.com", "secret")).rejects.toThrow("provider signup error");
    await expect(db.signIn("one@example.com", "secret")).rejects.toThrow("provider signin error");
    await expect(db.signUp("one@example.com", "secret")).rejects.toThrow("No s'ha pogut registrar");
    await expect(db.signIn("one@example.com", "secret")).rejects.toThrow("Credencials incorrectes");
    expect(fetchMock.mock.calls[0][0]).toBe("https://example.supabase.co/auth/v1/signup");
    expect(fetchMock.mock.calls[1][0]).toContain("/auth/v1/token?grant_type=password");
  });
  it("rejects database calls without configuration", async () => {
    await expect(db.listWaitingMatches()).rejects.toThrow("Configura Supabase");
    await expect(db.listPublicFinishedMatches()).rejects.toThrow("Configura Supabase");
    await expect(db.createMatch({}, "")).rejects.toThrow("Configura Supabase");
    await expect(db.listFinishedMatches("player-1", "")).rejects.toThrow("Configura Supabase");
    await expect(db.fetchMatch("id", "")).rejects.toThrow("Configura Supabase");
    await expect(db.updateMatch("id", {}, "")).rejects.toThrow("Configura Supabase");
    await expect(db.claimMatch("id", {}, "")).rejects.toThrow("Configura Supabase");
    await expect(db.finishMatch("id", {}, "")).rejects.toThrow("Configura Supabase");
    await expect(db.createPrivateMatch({}, "hash", "")).rejects.toThrow("Configura Supabase");
    await expect(db.findPrivateMatch("hash", "")).rejects.toThrow("Configura Supabase");
    await expect(db.claimPrivateMatch("id", {}, "", "player-2")).rejects.toThrow("Configura Supabase");
  });
  it("claims a waiting match only once", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("VITE_SUPABASE_ANON_KEY", "test-key");
    vi.resetModules();
    db = await import("./index.js");
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify([{ id: "match-1" }]), { status: 200 }))
      .mockResolvedValueOnce(new Response("[]", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(db.claimMatch("match-1", { status: "playing" }, "token")).resolves.toBe(true);
    await expect(db.claimMatch("match-1", { status: "playing" }, "token")).resolves.toBe(false);
    expect(fetchMock.mock.calls[0][0]).toContain("status=eq.waiting");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ status: "playing", state: { status: "playing" } });
  });
  it("creates and lists waiting matches and reports REST errors", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("VITE_SUPABASE_ANON_KEY", "test-key");
    vi.resetModules();
    db = await import("./index.js");
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify([{ id: "match-1" }]), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify([{ id: "match-2" }]), { status: 200 }))
      .mockResolvedValueOnce(new Response("database unavailable", { status: 503 }))
      .mockResolvedValueOnce(new Response("[]", { status: 200 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(db.createMatch({ status: "waiting" }, "token")).resolves.toEqual({ id: "match-1" });
    await expect(db.listWaitingMatches()).resolves.toEqual([{ id: "match-2" }]);
    await expect(db.listWaitingMatches()).rejects.toThrow("Supabase error 503: database unavailable");
    await expect(db.fetchMatch("missing", "token")).resolves.toBeNull();
    await db.updateMatch("match-1", { state: { board: [], version: 0 } }, null);
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe("Bearer token");
    expect(fetchMock.mock.calls[1][0]).toContain("status=eq.waiting");
    expect(fetchMock.mock.calls[1][0]).toContain("visibility=eq.public");
    expect(fetchMock.mock.calls[4][1].headers.Authorization).toBe("Bearer test-key");
  });
  it("lists recent public finished matches for the leaderboard", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("VITE_SUPABASE_ANON_KEY", "test-key");
    vi.resetModules();
    db = await import("./index.js");
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify([{ state: { status: "finished" } }]), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(db.listPublicFinishedMatches()).resolves.toEqual([{ state: { status: "finished" } }]);
    expect(fetchMock.mock.calls[0][0]).toContain("matches?status=eq.finished&visibility=eq.public");
    expect(fetchMock.mock.calls[0][0]).toContain("limit=500");
  });
  it("creates and finds private rooms through REST functions", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("VITE_SUPABASE_ANON_KEY", "test-key");
    vi.resetModules();
    db = await import("./index.js");
    const privateMatch = { id: "match-1", visibility: "private", status: "waiting" };
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify("match-1"), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify([privateMatch]), { status: 200 }))
      .mockResolvedValueOnce(new Response("[]", { status: 200 }))
      .mockResolvedValueOnce(new Response("true", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const roomCode = "23456789ABCD";
    await expect(db.createPrivateMatch({
      host_name: "Host", match_name: "Game", player1_id: "player-1", state: { status: "waiting" }
    }, roomCode, "token")).resolves.toEqual({ id: "match-1" });
    await expect(db.findPrivateMatch(roomCode, "token")).resolves.toEqual(privateMatch);
    await expect(db.findPrivateMatch("3456789ABCDE", "token")).resolves.toBeNull();
    await expect(db.claimPrivateMatch("match-1", { status: "playing" }, "token", "player-2", roomCode)).resolves.toBe(true);
    expect(fetchMock.mock.calls[0][0]).toContain("/rpc/create_private_match");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toMatchObject({
      p_match_name: "Game",
      p_room_code: roomCode
    });
    expect(fetchMock.mock.calls[1][0]).toContain("/rpc/find_private_match");
    expect(fetchMock.mock.calls[1][1].body).toContain(`"p_room_code":"${roomCode}"`);
    expect(fetchMock.mock.calls[3][0]).toContain("/rpc/claim_private_match");
    expect(fetchMock.mock.calls[3][1].body).toContain(`"p_room_code":"${roomCode}"`);
  });
  it("does not fetch private room code data with a match", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("VITE_SUPABASE_ANON_KEY", "test-key");
    vi.resetModules();
    db = await import("./index.js");
    const fetchMock = vi.fn().mockResolvedValue(new Response("[]", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await db.fetchMatch("match-1", "token");
    expect(fetchMock.mock.calls[0][0]).toContain("/rpc/fetch_match_by_id");
    expect(fetchMock.mock.calls[0][0]).not.toContain("code_hash");
    expect(fetchMock.mock.calls[0][1].body).toContain('"p_match_id":"match-1"');
  });
  it("stores the joining player's id when claiming a match", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("VITE_SUPABASE_ANON_KEY", "test-key");
    vi.resetModules();
    db = await import("./index.js");
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify([{ id: "match-1" }]), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await db.claimMatch("match-1", { status: "playing" }, "token", "player-2");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      status: "playing", state: { status: "playing" }, player2_id: "player-2"
    });
  });

  describe("private room codes", () => {
    it("generates a twelve-character code with secure random bytes", () => {
      const getRandomValues = vi.fn(bytes => {
        bytes.fill(0);
        return bytes;
      });
      vi.stubGlobal("crypto", { getRandomValues });
      expect(db.createPrivateRoomCode()).toBe("222222222222");
      expect(getRandomValues).toHaveBeenCalledWith(expect.any(Uint8Array));
    });
    it("fails when secure random generation is unavailable", () => {
      vi.stubGlobal("crypto", {});
      expect(() => db.createPrivateRoomCode()).toThrow("no permite generar códigos seguros");
    });
  });
  it("loads finished matches for a participant", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("VITE_SUPABASE_ANON_KEY", "test-key");
    vi.resetModules();
    db = await import("./index.js");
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
    db = await import("./index.js");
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
  it("reconnects lobby subscriptions, sends heartbeats, and handles malformed frames", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("VITE_SUPABASE_ANON_KEY", "test-key");
    vi.resetModules();
    db = await import("./index.js");
    vi.useFakeTimers();
    class FakeWebSocket {
      static OPEN = 1;
      static CLOSING = 2;
      static instances = [];
      constructor() {
        this.readyState = 0;
        this.listeners = {};
        this.sent = [];
        FakeWebSocket.instances.push(this);
      }
      addEventListener(type, callback) { this.listeners[type] = callback; }
      send(data) { this.sent.push(JSON.parse(data)); }
      emit(type, data) {
        if (type === "open") this.readyState = FakeWebSocket.OPEN;
        this.listeners[type]?.(data);
      }
      close() {
        this.readyState = 3;
        this.emit("close");
      }
    }
    vi.stubGlobal("WebSocket", FakeWebSocket);
    const reconnectCallbacks = [];
    vi.stubGlobal("setTimeout", callback => {
      reconnectCallbacks.push(callback);
      return reconnectCallbacks.length;
    });
    vi.stubGlobal("clearTimeout", vi.fn());
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const onChange = vi.fn();
    const onSubscribed = vi.fn();
    const subscription = db.subscribeToLobby(onChange, onSubscribed, null);
    const firstSocket = FakeWebSocket.instances[0];
    firstSocket.emit("open");
    firstSocket.emit("message", { data: "not-json" });
    firstSocket.emit("message", { data: JSON.stringify({ event: "phx_reply", ref: "1", payload: { status: "error" } }) });
    expect(errorSpy).toHaveBeenCalledTimes(2);
    firstSocket.emit("close");

    reconnectCallbacks.shift()();
    const secondSocket = FakeWebSocket.instances[1];
    secondSocket.emit("open");
    secondSocket.emit("message", { data: JSON.stringify({ event: "phx_reply", ref: "1", payload: { status: "ok" } }) });
    secondSocket.emit("message", { data: JSON.stringify({ event: "postgres_changes", payload: { type: "UPDATE" } }) });
    expect(onSubscribed).toHaveBeenCalledOnce();
    expect(onChange).toHaveBeenCalledWith({ type: "UPDATE" });
    vi.advanceTimersByTime(25000);
    expect(secondSocket.sent.some(message => message.event === "heartbeat")).toBe(true);

    secondSocket.emit("error");
    subscription.close();
    reconnectCallbacks.shift()();
    expect(FakeWebSocket.instances).toHaveLength(2);
  });
  it("tracks match presence, broadcasts state, and detects departing players", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("VITE_SUPABASE_ANON_KEY", "test-key");
    vi.resetModules();
    db = await import("./index.js");
    vi.useFakeTimers();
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
      addEventListener(type, callback) { this.listeners[type] = callback; }
      send(data) { this.sent.push(JSON.parse(data)); }
      emit(type, data) {
        if (type === "open") this.readyState = FakeWebSocket.OPEN;
        this.listeners[type]?.(data);
      }
      close() {
        this.readyState = 3;
        this.emit("close");
      }
    }
    vi.stubGlobal("WebSocket", FakeWebSocket);
    const onEvent = vi.fn();
    const subscription = db.subscribeToMatch("match-1", onEvent, "access-token", "presence-1", 2);
    const socket = FakeWebSocket.instances[0];
    expect(subscription.send({ state: { version: 1 } })).toBe(false);
    socket.emit("open");
    expect(socket.sent[0].topic).toBe("realtime:match-match-1");
    socket.emit("message", { data: JSON.stringify({ event: "phx_reply", ref: "1", payload: { status: "ok" } }) });
    expect(socket.sent.some(message => message.event === "presence" && message.payload.payload.player === 2)).toBe(true);
    socket.emit("message", { data: JSON.stringify({ event: "broadcast", payload: { payload: { state: { version: 2 } } } }) });
    socket.emit("message", { data: JSON.stringify({ event: "presence_diff", payload: { leaves: { "presence-1": {}, "presence-2": {} } } }) });
    socket.emit("message", { data: JSON.stringify({ event: "presence_diff", payload: { leaves: { "presence-1": {} } } }) });
    socket.emit("message", { data: "invalid-json" });
    expect(onEvent).toHaveBeenNthCalledWith(1, { state: { version: 2 } });
    expect(onEvent).toHaveBeenNthCalledWith(2, { presenceLeave: true });

    expect(subscription.send({ state: { version: 3 } })).toBe(true);
    vi.advanceTimersByTime(25000);
    expect(socket.sent.filter(message => message.event === "heartbeat")).toHaveLength(1);
    socket.readyState = 0;
    vi.advanceTimersByTime(25000);
    expect(socket.sent.filter(message => message.event === "heartbeat")).toHaveLength(1);
    subscription.close();
    expect(socket.readyState).toBe(3);

    const defaultSubscription = db.subscribeToMatch("match-2", onEvent, null);
    const defaultSocket = FakeWebSocket.instances[1];
    defaultSocket.emit("open");
    expect(defaultSocket.sent[0].payload.access_token).toBe("test-key");
    defaultSubscription.close();
  });
  it("finishes only matches in the expected status and supports page-exit requests", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("VITE_SUPABASE_ANON_KEY", "test-key");
    vi.resetModules();
    db = await import("./index.js");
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
  it("uses defaults when finishing a match without optional result metadata", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("VITE_SUPABASE_ANON_KEY", "test-key");
    vi.resetModules();
    db = await import("./index.js");
    const fetchMock = vi.fn().mockResolvedValue(new Response("[]", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(db.finishMatch("match-1", { status: "finished" }, undefined)).resolves.toBe(false);
    expect(fetchMock.mock.calls[0][0]).toContain("status=eq.playing");
    expect(fetchMock.mock.calls[0][1].body).toContain('"finish_reason":null');
    expect(fetchMock.mock.calls[0][1].body).toContain('"left_player":null');
  });
  it("updates one board cell without sending the full board to Supabase", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("VITE_SUPABASE_ANON_KEY", "test-key");
    vi.resetModules();
    db = await import("./index.js");
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);

    const board = [{ id: 0, owner: 1 }, { id: 1, owner: 0 }];
    const changedCell = { id: 1, owner: 2, value: 3 };
    await db.updateMatch("match-1", { state: { board, version: 3, scores: { 1: 0, 2: 3 } } }, "token", changedCell);
    expect(fetchMock.mock.calls[0][0]).toContain("/rpc/update_match_state");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      p_match_id: "match-1",
      p_state: { version: 3, scores: { 1: 0, 2: 3 } },
      p_cell_id: 1,
      p_cell: changedCell
    });
  });
});
