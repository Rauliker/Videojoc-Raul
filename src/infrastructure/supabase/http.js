import { isConfigured, key, url } from "./config.js";

/** Ejecuta una petición REST y convierte los errores de Supabase en errores visibles. */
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

/** Registra una cuenta mediante la API Auth REST, sin usar el SDK de Supabase. */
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

/** Inicia sesión mediante la API Auth REST, sin usar el SDK de Supabase. */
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

/** Renueva una sesión vigente usando el refresh token de Supabase Auth. */
export async function refreshSession(refreshToken) {
  if (!isConfigured()) throw new Error("Configura Supabase al fitxer .env");
  const response = await fetch(`${url}/auth/v1/token?grant_type=refresh_token`, {
    method: "POST",
    headers: { apikey: key, "Content-Type": "application/json" },
    body: JSON.stringify({ refresh_token: refreshToken })
  });
  if (response.status === 400 || response.status === 401 || response.status === 403) return null;
  const data = await response.json();
  if (!response.ok) throw new Error(data.msg || data.message || `Supabase Auth error ${response.status}`);
  return data;
}

/** Comprueba en Supabase Auth que el token todavía identifica a un usuario válido. */
export async function getCurrentUser(token) {
  if (!isConfigured()) throw new Error("Configura Supabase al fitxer .env");
  const response = await fetch(`${url}/auth/v1/user`, {
    headers: { apikey: key, Authorization: `Bearer ${token}` }
  });
  if (response.status === 401 || response.status === 403) return null;
  if (!response.ok) throw new Error(`Supabase Auth error ${response.status}: ${await response.text()}`);
  return response.json();
}

/** Lista las salas públicas que todavía esperan a un segundo jugador. */
export async function listWaitingMatches() {
  return request("matches?status=eq.waiting&visibility=eq.public&select=id,created_at,host_name,match_name,state&order=created_at.desc");
}

/** Lista las partidas públicas finalizadas más recientes para calcular el ranking. */
export async function listPublicFinishedMatches() {
  return request("matches?status=eq.finished&visibility=eq.public&select=state,finished_at&order=finished_at.desc.nullslast&limit=500");
}

/** Obtiene el historial finalizado asociado a la identidad del jugador. */
export async function listFinishedMatches(playerId, token) {
  const participantFilter = encodeURIComponent(`(player1_id.eq.${playerId},player2_id.eq.${playerId})`);
  return request(`matches?status=eq.finished&or=${participantFilter}&select=id,created_at,host_name,player1_id,player2_id,finished_at,finish_reason,left_player,state&order=finished_at.desc.nullslast`, {}, token);
}

/** Crea una sala y devuelve la fila que genera Postgres. */
export async function createMatch(match, token) {
  const rows = await request("matches", {
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify(match)
  }, token);
  return rows[0];
}

/** Crea una sala privada y guarda su código de acceso en una transacción SQL. */
export async function createPrivateMatch(match, roomCode, token) {
  const id = await request("rpc/create_private_match", {
    method: "POST",
    body: JSON.stringify({
      p_host_name: match.host_name,
      p_match_name: match.match_name,
      p_player1_id: match.player1_id,
      p_state: match.state,
      p_room_code: roomCode
    })
  }, token);
  return { id };
}

/** Busca una sala privada usando su código de acceso. */
export async function findPrivateMatch(roomCode, token) {
  const rows = await request("rpc/find_private_match", {
    method: "POST",
    body: JSON.stringify({ p_room_code: roomCode })
  }, token);
  return rows[0] || null;
}

/** Reclama una sala privada solo si todavía no tiene rival. */
export async function claimPrivateMatch(id, state, token, player2Id, roomCode) {
  return request("rpc/claim_private_match", {
    method: "POST",
    body: JSON.stringify({
      p_match_id: id,
      p_state: state,
      p_player2_id: player2Id,
      p_room_code: roomCode
    })
  }, token);
}

/** Persiste metadatos de partida y, si corresponde, solo la casilla modificada. */
export async function updateMatch(id, patch, token, changedCell = null) {
  const state = { ...patch.state };
  delete state.board;
  return request("rpc/update_match_state", {
    method: "POST",
    body: JSON.stringify({
      p_match_id: id,
      p_state: state,
      p_cell_id: changedCell?.id ?? null,
      p_cell: changedCell
    })
  }, token);
}

/** Reclama una sala pendiente mediante una actualización condicional atómica. */
export async function claimMatch(id, state, token, player2Id) {
  const rows = await request(`matches?id=eq.${encodeURIComponent(id)}&status=eq.waiting`, {
    method: "PATCH",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({ status: "playing", state, ...(player2Id ? { player2_id: player2Id } : {}) })
  }, token);
  return rows.length > 0;
}

/** Finaliza una partida solo si conserva el estado esperado. */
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

/** Recupera una partida por su identificador, o null si ya no existe. */
export async function fetchMatch(id, token, roomCode = null) {
  const rows = await request("rpc/fetch_match_by_id", {
    method: "POST",
    body: JSON.stringify({ p_match_id: id, p_room_code: roomCode })
  }, token);
  return rows[0] || null;
}
