import { isConfigured, key, url } from "./config.js";

/** Gestiona las suscripciones WebSocket del lobby y las partidas. */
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

/** Abre un canal de estado y presencia para una partida concreta. */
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
    } catch { /* Ignora tramas WebSocket malformadas. */ }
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
