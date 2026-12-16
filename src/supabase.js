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

export async function claimMatch(id, state, token) {
  const rows = await request(`matches?id=eq.${encodeURIComponent(id)}&status=eq.waiting`, {
    method: "PATCH",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({ status: "playing", state })
  }, token);
  return rows.length > 0;
}

export async function finishMatch(id, state, token, { expectedStatus = "playing", keepalive = false } = {}) {
  const rows = await request(`matches?id=eq.${encodeURIComponent(id)}&status=eq.${encodeURIComponent(expectedStatus)}`, {
    method: "PATCH",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({ status: "finished", state }),
    keepalive
  }, token);
  return rows.length > 0;
}

export async function fetchMatch(id, token) {
  const rows = await request(`matches?id=eq.${encodeURIComponent(id)}&select=*`, {}, token);
  return rows[0] || null;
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
