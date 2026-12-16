const url = import.meta.env.VITE_SUPABASE_URL?.replace(/\/$/, "");
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

export function isConfigured() {
  return Boolean(url && key && !url.includes("YOUR_PROJECT") && !key.includes("YOUR_SUPABASE"));
}

async function request(path, options = {}, token = key) {
  if (!isConfigured()) throw new Error("Configura Supabase al fitxer .env");
  const response = await fetch(`${url}/rest/v1/${path}`, {
    ...options,
    headers: {
      apikey: key,
      Authorization: `Bearer ${token || key}`,
      "Content-Type": "application/json",
      ...(options.headers || {})
    }
  });
  if (!response.ok) throw new Error(`Supabase error ${response.status}: ${await response.text()}`);
  return response.status === 204 ? null : response.json();
}

export async function signUp(email, password) {
  if (!isConfigured()) throw new Error("Configura Supabase al fitxer .env");
  const response = await fetch(`${url}/auth/v1/signup`, {
    method: "POST",
    headers: { apikey: key, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password })
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.msg || data.message || "No s'ha pogut registrar");
  return data;
}

export async function signIn(email, password) {
  if (!isConfigured()) throw new Error("Configura Supabase al fitxer .env");
  const response = await fetch(`${url}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: key, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password })
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.msg || data.message || "Credencials incorrectes");
  return data;
}

export async function listWaitingMatches() {
  return request("matches?status=eq.waiting&select=id,created_at,host_name&order=created_at.desc");
}

export async function listFinishedMatches(playerId, token) {
  const participantFilter = encodeURIComponent(`(player1_id.eq.${playerId},player2_id.eq.${playerId})`);
  return request(`matches?status=eq.finished&or=${participantFilter}&select=id,created_at,host_name,player1_id,player2_id,finished_at,finish_reason,left_player,state&order=finished_at.desc.nullslast`, {}, token);
}

export async function createMatch(match, token) {
  const rows = await request("matches", {
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify(match)
  }, token);
  return rows[0];
}

export async function updateMatch(id, patch, token) {
  return request(`matches?id=eq.${encodeURIComponent(id)}&status=eq.playing`, {
    method: "PATCH",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify(patch)
  }, token);
}

export async function claimMatch(id, state, token, player2Id) {
  const rows = await request(`matches?id=eq.${encodeURIComponent(id)}&status=eq.waiting`, {
    method: "PATCH",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({ status: "playing", state, ...(player2Id ? { player2_id: player2Id } : {}) })
  }, token);
  return rows.length > 0;
}

export async function finishMatch(id, state, token, { expectedStatus = "playing", keepalive = false } = {}) {
  const finishedAt = state.finished_at ? new Date(state.finished_at).toISOString() : new Date().toISOString();
  const rows = await request(`matches?id=eq.${encodeURIComponent(id)}&status=eq.${encodeURIComponent(expectedStatus)}`, {
    method: "PATCH",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({
      status: "finished",
      state,
      finished_at: finishedAt,
      finish_reason: state.finish_reason || null,
      left_player: state.left_player ?? null
    }),
    keepalive
  }, token);
  return rows.length > 0;
}

export async function fetchMatch(id, token) {
  const rows = await request(`matches?id=eq.${encodeURIComponent(id)}&select=*`, {}, token);
  return rows[0] || null;
}

export function subscribeToLobby(onChange, onSubscribed, accessToken = key) {
  if (!isConfigured()) return { close() {} };
  const wsUrl = url.replace("https://", "wss://").replace("http://", "ws://");
  const topic = "realtime:public:matches";
  let socket = null;
  let heartbeat = null;
  let reconnectTimer = null;
  let retryDelay = 1000;
  let closed = false;

  const clearHeartbeat = () => {
    clearInterval(heartbeat);
    heartbeat = null;
  };
  const reconnect = () => {
    if (closed || reconnectTimer) return;
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      connect();
    }, retryDelay);
    retryDelay = Math.min(retryDelay * 2, 15000);
  };
  const connect = () => {
    if (closed) return;
    const currentSocket = new WebSocket(`${wsUrl}/realtime/v1/websocket?apikey=${encodeURIComponent(key)}&vsn=1.0.0`);
    socket = currentSocket;
    currentSocket.addEventListener("open", () => {
      currentSocket.send(JSON.stringify({
        topic,
        event: "phx_join",
        payload: {
          config: {
            broadcast: { ack: false, self: false },
            presence: { key: "" },
            postgres_changes: [{ event: "*", schema: "public", table: "matches" }],
            private: false
          },
          access_token: accessToken || key
        },
        ref: "1"
      }));
    });
    currentSocket.addEventListener("message", event => {
      try {
        const message = JSON.parse(event.data);
        if (message.event === "phx_reply" && message.ref === "1") {
          if (message.payload?.status === "ok") {
            retryDelay = 1000;
            clearHeartbeat();
            heartbeat = setInterval(() => {
              if (currentSocket.readyState === WebSocket.OPEN) {
                currentSocket.send(JSON.stringify({
                  topic: "phoenix",
                  event: "heartbeat",
                  payload: {},
                  ref: String(Date.now())
                }));
              }
            }, 25000);
            onSubscribed();
          } else {
            console.error("No se pudo suscribir al lobby de Supabase:", message.payload);
            currentSocket.close();
          }
        } else if (message.event === "postgres_changes") {
          onChange(message.payload?.data || message.payload);
        }
      } catch {
        console.error("Supabase envió un mensaje de Realtime no válido.");
      }
    });
    currentSocket.addEventListener("close", () => {
      clearHeartbeat();
      if (socket === currentSocket) socket = null;
      reconnect();
    });
    currentSocket.addEventListener("error", () => currentSocket.close());
  };

  connect();
  return {
    close() {
      closed = true;
      clearHeartbeat();
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
      if (socket && socket.readyState < WebSocket.CLOSING) socket.close();
      socket = null;
    }
  };
}

export function subscribeToMatch(matchId, onEvent, accessToken = key, presenceKey = "", player = null) {
  if (!isConfigured()) return { close() {} };
  const wsUrl = url.replace("https://", "wss://").replace("http://", "ws://");
  const socket = new WebSocket(`${wsUrl}/realtime/v1/websocket?apikey=${encodeURIComponent(key)}&vsn=1.0.0`);
  const topic = `realtime:match-${matchId}`;
  let heartbeat;
  socket.addEventListener("open", () => {
    socket.send(JSON.stringify({
      topic, event: "phx_join", payload: {
        config: { broadcast: { ack: false, self: false }, presence: { key: presenceKey },
          postgres_changes: [], private: false },
        access_token: accessToken || key
      }, ref: "1"
    }));
    heartbeat = setInterval(() => {
      if (socket.readyState === WebSocket.OPEN)
        socket.send(JSON.stringify({ topic: "phoenix", event: "heartbeat", payload: {}, ref: String(Date.now()) }));
    }, 25000);
  });
  socket.addEventListener("message", event => {
    try {
      const msg = JSON.parse(event.data);
      if (msg.event === "broadcast" && msg.payload?.payload) onEvent(msg.payload.payload);
      if (msg.event === "phx_reply" && msg.ref === "1" && msg.payload?.status === "ok" && player !== null) {
        socket.send(JSON.stringify({
          topic, event: "presence",
          payload: { event: "track", payload: { player } },
          ref: String(Date.now())
        }));
      }
      if (msg.event === "presence_diff" && msg.payload?.leaves) {
        const departed = Object.keys(msg.payload.leaves).filter(key => key !== presenceKey);
        if (departed.length) onEvent({ presenceLeave: true });
      }
    } catch { /* Ignore malformed frames. */ }
  });
  return {
    send(payload) {
      if (socket.readyState !== WebSocket.OPEN) return false;
      socket.send(JSON.stringify({
        topic, event: "broadcast", payload: { type: "broadcast", event: "state", payload },
        ref: String(Date.now())
      }));
      return true;
    },
    close() {
      clearInterval(heartbeat);
      if (socket.readyState < WebSocket.CLOSING) socket.close();
    }
  };
}
