import "./style.css";
import { createBoard, captureCell, getWinner, isGameOver, isBoardFull, DURATION_SECONDS } from "./domain/game.js";
import * as db from "./infrastructure/supabase/index.js";
import { createConfirmAction } from "./presentation/confirm-dialog.js";
import { escapeHtml } from "./presentation/escape-html.js";
import { renderGameView } from "./presentation/views/game.js";
import { renderHistoryMatches, renderHistoryView } from "./presentation/views/history.js";
import { renderHomeView } from "./presentation/views/home.js";
import { renderLobbyView } from "./presentation/views/lobby.js";

/** Punto de composición de la aplicación: coordina vistas, reglas y adaptadores. */
const view = document.querySelector("#view");
const userLabel = document.querySelector("#user-label");
let session = JSON.parse(localStorage.getItem("nc_session") || "null");
let currentMatch = null;
let channel = null;
let lobbyChannel = null;
let lobbyChannelToken = null;
let matchesRequestId = 0;
let state = null;
let timerId = null;
let lobbyTimerId = null;
let notice = "";
let currentPlayer = 1;
let currentDemo = false;
let channelMatchId = null;
let scorePulseUntil = 0;
let stableHash = location.hash || "#/";
const presenceKey = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
const confirmAction = createConfirmAction(view);
const name = () => session?.user?.email?.split("@")[0] || "Convidat";
const token = () => session?.access_token;
/** Conserva una identidad estable cuando la persona juega como invitada. */
function playerId() {
  if (session?.user?.id) return session.user.id;
  let guestId = localStorage.getItem("nc_guest_id");
  if (!guestId) {
    guestId = globalThis.crypto?.randomUUID?.() || `guest-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    localStorage.setItem("nc_guest_id", guestId);
  }
  return guestId;
}

/** Persiste la sesión de Supabase y actualiza la etiqueta de cuenta. */
function setSession(data) {
  session = data;
  localStorage.setItem("nc_session", JSON.stringify(data));
  userLabel.textContent = name();
}
/** Selecciona la vista activa según el estado de navegación y de la partida. */
function render() {
  if (currentMatch && ["playing", "finished"].includes(state?.status)) renderGame(currentPlayer, currentDemo);
  else if (currentMatch && state?.status === "waiting") renderLobby();
  else if (location.hash.startsWith("#/history")) renderHistory();
  else renderHome();
}
/** Muestra un aviso y vuelve a pintar la vista actual. */
function show(message) { notice = message; render(); }
/** Limpia la partida activa, sus temporizadores y vuelve a la pantalla inicial. */
function resetHome() {
  currentMatch = null;
  state = null;
  notice = "";
  if (channel) channel.close();
  channel = null;
  channelMatchId = null;
  clearInterval(timerId);
  clearInterval(lobbyTimerId);
  lobbyTimerId = null;
  stableHash = "#/";
  location.hash = "/";
  renderHome();
}
const createConfirmation = {
  title: "¿Crear una partida?",
  message: db.isConfigured()
    ? "Se creará una sala nueva. Cuando se una otra persona, empezará la partida."
    : "Se iniciará una partida de demostración en este dispositivo.",
  confirmText: "Crear partida"
};
const leaveConfirmation = {
  title: "¿Salir de la partida?",
  message: "La partida terminará para ambos jugadores y se guardará el resultado actual.",
  confirmText: "Salir y finalizar",
  danger: true
};
function renderHome() {
  view.innerHTML = renderHomeView({ notice, session, name: name() });
  document.querySelector("#create").onclick = () => confirmAction(createConfirmation, createNewMatch);
  document.querySelector("#refresh").onclick = loadMatches;
  document.querySelector("#logout")?.addEventListener("click", () => {
    localStorage.removeItem("nc_session");
    session = null;
    userLabel.textContent = name();
    show("Sessió tancada.");
  });
  document.querySelector("#login")?.addEventListener("click", () => auth("login"));
  document.querySelector("#register")?.addEventListener("click", () => auth("register"));
  if (db.isConfigured()) {
    if (lobbyChannel && lobbyChannelToken !== (token() || "")) {
      lobbyChannel.close();
      lobbyChannel = null;
    }
    if (!lobbyChannel) {
      lobbyChannelToken = token() || "";
      lobbyChannel = db.subscribeToLobby(loadMatches, loadMatches, token());
    }
  }
  loadMatches();
}
/** Autentica o registra la cuenta y transforma errores del adaptador en avisos. */
async function auth(kind) {
  try {
    const email = document.querySelector("#email").value.trim();
    const password = document.querySelector("#password").value;
    const result = kind === "login" ? await db.signIn(email, password) : await db.signUp(email, password);
    if (result.access_token) setSession(result);
    show(kind === "login"
      ? "Sessió iniciada."
      : result.access_token
        ? "Registre correcte i sessió iniciada."
        : "Registre correcte. Revisa el correu per confirmar el compte i després inicia sessió.");
  } catch (e) { show(e.message); }
}
/** Actualiza el listado de salas sin permitir que respuestas antiguas lo reemplacen. */
async function loadMatches() {
  const requestId = ++matchesRequestId;
  const list = document.querySelector("#matches");
  if (!list) return;
  if (!db.isConfigured()) {
    list.innerHTML = '<div class="empty">Configura Supabase per veure partides en línia. Pots crear una partida de demostració.</div>';
    return;
  }
  try {
    const matches = await db.listWaitingMatches();
    if (requestId !== matchesRequestId) return;
    list.innerHTML = matches.length ? matches.map(m => `<div class="match"><span>${escapeHtml(m.host_name || "Jugador")} · ${new Date(m.created_at).toLocaleTimeString()}</span><button data-join="${escapeHtml(m.id)}">Unir-me</button></div>`).join("") : '<div class="empty">No hi ha partides pendents.</div>';
    list.querySelectorAll("[data-join]").forEach(b => b.onclick = () => confirmAction({
      title: "¿Unirte a esta partida?",
      message: "Al unirte empezará la partida y solo habrá sitio para dos jugadores.",
      confirmText: "Unirme"
    }, () => joinMatch(b.dataset.join)));
  } catch (e) {
    if (requestId === matchesRequestId) list.innerHTML = `<div class="empty">${escapeHtml(e.message)}</div>`;
  }
}
/** Presenta el historial y conecta su acción de actualización. */
function renderHistory() {
  view.innerHTML = renderHistoryView(notice);
  document.querySelector("#history-refresh").onclick = loadHistory;
  loadHistory();
}
/** Carga las partidas finalizadas y delega su presentación a la vista. */
async function loadHistory() {
  const list = document.querySelector("#history-list");
  if (!list) return;
  if (!db.isConfigured()) {
    list.innerHTML = '<div class="empty">Configura Supabase para consultar el historial en línea.</div>';
    return;
  }
  try {
    const matches = await db.listFinishedMatches(playerId(), token());
    list.innerHTML = renderHistoryMatches(matches, playerId(), getWinner);
  } catch (e) {
    list.innerHTML = `<div class="empty">${escapeHtml(e.message)}</div>`;
  }
}
/** Crea una sala en Supabase o inicia una partida local de demostración. */
async function createNewMatch() {
  const board = createBoard();
  const initial = { board, scores: { 1: 0, 2: 0 }, players: { 1: name(), 2: "Esperant rival" },
    started_at: null, ends_at: null, status: "waiting", version: 0 };
  if (!db.isConfigured()) {
    currentMatch = { id: "demo", ...initial, status: "playing", started_at: Date.now(), ends_at: Date.now() + DURATION_SECONDS * 1000 };
    currentMatch.players[2] = "Rival (demo)";
    state = currentMatch;
    currentPlayer = 1;
    currentDemo = true;
    renderGame(1, true);
    return;
  }
  try {
    const row = await db.createMatch({ host_name: name(), player1_id: playerId(), status: "waiting", state: initial }, token());
    currentMatch = { id: row.id, ...initial, status: "waiting" };
    state = currentMatch;
    currentPlayer = 1;
    currentDemo = false;
    notice = "Partida creada. Esperant que s'uneixi un rival...";
    renderLobby();
  } catch (e) { show(e.message); }
}
/** Muestra la sala pendiente y comienza la comprobación de oponentes. */
function renderLobby() {
  clearInterval(timerId);
  view.innerHTML = renderLobbyView(notice);
  document.querySelector("#back").onclick = () => confirmAction({
    title: "¿Cancelar la sala?",
    message: "La sala se cerrará y ya no aparecerá entre las partidas disponibles.",
    confirmText: "Cancelar partida",
    danger: true
  }, cancelWaitingMatch);
  clearInterval(lobbyTimerId);
  lobbyTimerId = setInterval(checkForOpponent, 2000);
}
/** Cancela una sala pendiente, contemplando la carrera con la unión de rival. */
async function cancelWaitingMatch() {
  const match = currentMatch;
  clearInterval(lobbyTimerId);
  lobbyTimerId = null;
  let errorMessage = "";
  if (match && !currentDemo && match.id !== "demo") {
    try {
      const saved = await db.finishMatch(match.id, {
        ...state, status: "finished", finish_reason: "host_left", left_player: 1, finished_at: Date.now()
      }, token(), { expectedStatus: "waiting" });
      if (!saved) {
        const row = await db.fetchMatch(match.id, token());
        if (row?.status === "playing" && row.state?.status === "playing") {
          currentMatch = { id: row.id, ...row.state };
          state = currentMatch;
          currentPlayer = 1;
          currentDemo = false;
          await finishMatch("player_left");
          return;
        }
      }
    } catch (e) {
      errorMessage = e.message;
    }
  }
  resetHome();
  if (errorMessage) {
    notice = errorMessage;
    renderHome();
  }
}
/** Comprueba si la sala pendiente recibió un rival o dejó de existir. */
async function checkForOpponent() {
  if (!currentMatch || state?.status !== "waiting") return;
  try {
    const row = await db.fetchMatch(currentMatch.id, token());
    if (!row) {
      clearInterval(lobbyTimerId);
      lobbyTimerId = null;
      currentMatch = null;
      state = null;
      show("La partida ja no existeix.");
      return;
    }
    if (["playing", "finished"].includes(row.state?.status)) {
      clearInterval(lobbyTimerId);
      lobbyTimerId = null;
      currentMatch = { id: row.id, ...row.state };
      state = currentMatch;
      notice = "";
      renderGame(1, false);
    }
  } catch (e) {
    notice = e.message;
    const message = view.querySelector(".notice");
    if (message) message.textContent = notice;
  }
}
/** Valida y reclama una sala pendiente antes de entrar como segundo jugador. */
async function joinMatch(id) {
  try {
    const row = await db.fetchMatch(id, token());
    if (!row) throw new Error("Aquesta partida ja no existeix.");
    if (row.status !== "waiting" || row.state?.status !== "waiting") throw new Error("Aquesta partida ja té un rival.");
    const match = { id: row.id, ...row.state };
    match.players[2] = name();
    match.status = "playing";
    match.started_at = Date.now();
    match.ends_at = Date.now() + DURATION_SECONDS * 1000;
    if (!await db.claimMatch(id, match, token(), playerId())) throw new Error("Aquesta partida ja té un rival o ha finalitzat.");
    currentMatch = match;
    state = match;
    currentPlayer = 2;
    currentDemo = false;
    notice = "";
    renderGame(2, false);
  } catch (e) { show(e.message); }
}
/** Dibuja el estado del juego y mantiene las suscripciones/timers activos. */
function renderGame(player, demo) {
  state = currentMatch;
  const me = player;
  currentPlayer = player;
  currentDemo = demo;
  clearInterval(lobbyTimerId);
  lobbyTimerId = null;
  const paint = () => {
    const left = Math.max(0, Math.ceil((state.ends_at - Date.now()) / 1000));
    const finished = state.status === "finished";
    const winner = finished ? state.winner : left === 0 ? getWinner(state.scores) : null;
    view.innerHTML = renderGameView({
      state,
      player: me,
      demo,
      notice,
      winner,
      secondsLeft: left,
      scorePulseUntil
    });
    document.querySelector("#back").onclick = finished ? resetHome : () => confirmAction(leaveConfirmation, () => finishMatch("player_left"));
    document.querySelector("#again")?.addEventListener("click", resetHome);
    document.querySelectorAll("[data-cell]").forEach(button => button.onclick = () => makeMove(me, Number(button.dataset.cell), demo));
  };
  paint();
  if (channel && channelMatchId !== currentMatch.id) {
    channel.close();
    channel = null;
    channelMatchId = null;
  }
  if (!demo && currentMatch.id !== "demo" && state.status === "playing" && !channel) {
    channelMatchId = currentMatch.id;
    channel = db.subscribeToMatch(currentMatch.id, incoming => {
      if (incoming?.state && incoming.state.version > state.version) scorePulseUntil = Date.now() + 600;
      if (incoming?.presenceLeave && state?.status === "playing") {
        finishMatch("opponent_left");
      } else if (incoming?.state && incoming.state.status === "finished") {
        state = incoming.state;
        currentMatch = { ...currentMatch, ...incoming.state };
        scorePulseUntil = Date.now() + 600;
        notice = incoming.state.finish_reason === "time"
          ? "El temps s'ha acabat. Resultat final:"
          : incoming.state.finish_reason === "board_full"
            ? "S'han omplert totes les caselles. Resultat final:"
            : "El rival ha sortit. Partida finalitzada:";
        renderGame(currentPlayer, currentDemo);
      } else if (incoming?.state && incoming.state.version > state.version) {
        state = incoming.state;
        currentMatch = { ...currentMatch, ...incoming.state };
        notice = "El rival ha actualitzat la partida.";
        if (isBoardFull(state.board)) finishMatch("board_full");
        else renderGame(currentPlayer, currentDemo);
      }
    }, token(), presenceKey, currentPlayer);
  }
  if (state.status === "finished" && channel) {
    channel.close();
    channel = null;
    channelMatchId = null;
  }
  clearInterval(timerId);
  timerId = state.status === "finished" ? null : setInterval(() => {
    if (state?.status === "playing" && isGameOver(state.ends_at)) {
      clearInterval(timerId);
      finishMatch("time");
    }
    else if (document.querySelector(".timer")) document.querySelector(".timer").textContent = `${Math.max(0, Math.ceil((state.ends_at - Date.now()) / 1000))}s`;
  }, 250);
}
/** Finaliza una partida una sola vez y sincroniza el resultado con Supabase. */
async function finishMatch(reason, { keepalive = false, renderResult = true } = {}) {
  if (!currentMatch || state?.status !== "playing") return;
  const leftPlayer = reason === "player_left" ? currentPlayer : reason === "opponent_left" ? 3 - currentPlayer : null;
  const finishedState = {
    ...state,
    status: "finished",
    finish_reason: reason,
    left_player: leftPlayer,
    finished_at: Date.now(),
    winner: getWinner(state.scores)
  };
  state = currentMatch = finishedState;
  if (channel) {
    channel.send({ state: finishedState });
    channel.close();
    channel = null;
    channelMatchId = null;
  }
  clearInterval(timerId);
  if (renderResult) {
    notice = reason === "time"
      ? "S'ha acabat el temps. Resultat final:"
      : reason === "board_full"
        ? "S'han omplert totes les caselles. Resultat final:"
        : "Partida finalitzada perquè un jugador ha sortit.";
    renderGame(currentPlayer, currentDemo);
  }
  if (!currentDemo && currentMatch.id !== "demo") {
    try {
      const saved = await db.finishMatch(currentMatch.id, finishedState, token(), { keepalive });
      if (!saved) {
        const row = await db.fetchMatch(currentMatch.id, token());
        if (row?.state?.status === "finished") {
          state = currentMatch = { id: row.id, ...row.state };
          if (renderResult) renderGame(currentPlayer, currentDemo);
        } else {
          notice = "No s'ha pogut desar el final de la partida. Actualitza per tornar-ho a provar.";
          if (renderResult) renderGame(currentPlayer, currentDemo);
        }
      }
    } catch (e) {
      notice = `No s'ha pogut desar el final de la partida: ${e.message}`;
      if (renderResult) renderGame(currentPlayer, currentDemo);
    }
  }
}
/** Aplica un movimiento local, simula rival en demo o sincroniza el estado remoto. */
async function makeMove(player, index, demo) {
  const result = captureCell(state.board, player, index);
  if (!result.ok || isGameOver(state.ends_at)) return;
  notice = "";
  state = { ...state, board: result.board, scores: { ...state.scores, [player]: state.scores[player] + result.points }, version: state.version + 1 };
  currentMatch = state;
  if (demo) {
    // El rival de demostración elige una jugada legal para que la partida local avance.
    const options = state.board.filter(c => c.owner === 0 && c.id >= 0);
    const rivalMove = options.find(c => {
      const row = Math.floor(c.id / 8), col = c.id % 8;
      return [row > 0 ? c.id - 8 : -1, row < 7 ? c.id + 8 : -1, col > 0 ? c.id - 1 : -1, col < 7 ? c.id + 1 : -1]
        .some(i => i >= 0 && state.board[i].owner === 3 - player);
    });
    if (rivalMove) {
      const rivalResult = captureCell(state.board, 3 - player, rivalMove.id);
      if (rivalResult.ok) state = { ...state, board: rivalResult.board, scores: { ...state.scores, [3 - player]: state.scores[3 - player] + rivalResult.points }, version: state.version + 1 };
    }
  }
  if (isBoardFull(state.board)) {
      await finishMatch("board_full");
      return;
  }
  if (!demo) {
    channel?.send({ state });
    try { await db.updateMatch(currentMatch.id, { state }, token()); } catch (e) { notice = e.message; }
  }
  renderGame(player, demo);
}
window.addEventListener("hashchange", route);
window.addEventListener("beforeunload", event => {
  if (["waiting", "playing"].includes(state?.status)) {
    event.preventDefault();
    event.returnValue = "";
  }
});
window.addEventListener("pagehide", () => {
  if (!currentMatch || !["waiting", "playing"].includes(state?.status)) return;
  const expectedStatus = state.status;
  const finishedState = {
    ...state,
    status: "finished",
    finish_reason: expectedStatus === "waiting" ? "host_left" : "player_left",
    left_player: expectedStatus === "waiting" ? 1 : currentPlayer,
    finished_at: Date.now(),
    winner: getWinner(state.scores)
  };
  channel?.send({ state: finishedState });
  if (!currentDemo && currentMatch.id !== "demo") {
    db.finishMatch(currentMatch.id, finishedState, token(), { expectedStatus, keepalive: true })
      .catch(error => console.error("No s'ha pogut finalitzar la partida en sortir:", error));
  }
});
/** Protege las partidas activas al navegar y solicita confirmación para salir. */
function route() {
  const nextHash = location.hash || "#/";
  if (currentMatch && state?.status === "finished" && nextHash !== stableHash) {
    currentMatch = null;
    state = null;
    currentDemo = false;
  }
  if (currentMatch && ["waiting", "playing"].includes(state?.status) && nextHash !== stableHash) {
    location.hash = stableHash;
    const destination = nextHash.startsWith("#/history") ? "#/history" : nextHash;
    confirmAction({
      ...leaveConfirmation,
      message: state.status === "waiting"
        ? "Si sales ahora, la sala que has creado se cerrará."
        : leaveConfirmation.message
    }, async () => {
      if (state.status === "waiting") await cancelWaitingMatch();
      else {
        await finishMatch("player_left");
        resetHome();
      }
      if (destination === "#/play" || destination === "#/history") location.hash = destination;
    });
    return;
  }
  stableHash = nextHash;
  if (nextHash.startsWith("#/play") && !currentMatch) {
    confirmAction(createConfirmation, createNewMatch);
  } else if (!currentMatch) {
    notice = "";
    if (nextHash.startsWith("#/history")) renderHistory();
    else renderHome();
  }
}
userLabel.textContent = name();
route();
