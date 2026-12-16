import "./style.css";
import { createBoard, captureCell, getWinner, isGameOver, DURATION_SECONDS } from "./game.js";
import * as db from "./supabase.js";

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
let confirmationOpen = false;
let actionInProgress = false;
const presenceKey = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
const name = () => session?.user?.email?.split("@")[0] || "Convidat";
const token = () => session?.access_token;
function playerId() {
  if (session?.user?.id) return session.user.id;
  let guestId = localStorage.getItem("nc_guest_id");
  if (!guestId) {
    guestId = globalThis.crypto?.randomUUID?.() || `guest-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    localStorage.setItem("nc_guest_id", guestId);
  }
  return guestId;
}

function setSession(data) {
  session = data;
  localStorage.setItem("nc_session", JSON.stringify(data));
  userLabel.textContent = name();
}
function render() {
  if (currentMatch && ["playing", "finished"].includes(state?.status)) renderGame(currentPlayer, currentDemo);
  else if (currentMatch && state?.status === "waiting") renderLobby();
  else if (location.hash.startsWith("#/history")) renderHistory();
  else renderHome();
}
function show(message) { notice = message; render(); }
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
}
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
function askConfirmation({ title, message, confirmText, cancelText = "Cancelar", danger = false }) {
  if (confirmationOpen) return Promise.resolve(false);
  confirmationOpen = true;
  return new Promise(resolve => {
    const previousFocus = document.activeElement;
    const overlay = document.createElement("div");
    overlay.className = "confirm-backdrop";
    overlay.innerHTML = `
      <section class="confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-message" tabindex="-1">
        <div class="eyebrow">Confirmación</div>
        <h2 id="confirm-title">${escapeHtml(title)}</h2>
        <p id="confirm-message">${escapeHtml(message)}</p>
        <div class="confirm-actions">
          <button type="button" class="secondary" data-cancel>${escapeHtml(cancelText)}</button>
          <button type="button" class="${danger ? "danger" : ""}" data-confirm>${escapeHtml(confirmText)}</button>
        </div>
      </section>`;
    const cancelButton = overlay.querySelector("[data-cancel]");
    const confirmButton = overlay.querySelector("[data-confirm]");
    let resolved = false;
    const close = confirmed => {
      if (resolved) return;
      resolved = true;
      confirmationOpen = false;
      overlay.remove();
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus();
      resolve(confirmed);
    };
    cancelButton.addEventListener("click", () => close(false));
    confirmButton.addEventListener("click", () => close(true));
    overlay.addEventListener("click", event => {
      if (event.target === overlay) close(false);
    });
    overlay.addEventListener("keydown", event => {
      if (event.key === "Escape") {
        event.preventDefault();
        close(false);
      }
      if (event.key === "Tab") {
        const backwards = event.shiftKey && document.activeElement === cancelButton;
        const forwards = !event.shiftKey && document.activeElement === confirmButton;
        if (backwards) {
          event.preventDefault();
          confirmButton.focus();
        } else if (forwards) {
          event.preventDefault();
          cancelButton.focus();
        }
      }
    });
    view.append(overlay);
    cancelButton.focus();
  });
}
async function confirmAction(options, action) {
  if (actionInProgress) return;
  if (!await askConfirmation(options)) return;
  actionInProgress = true;
  try {
    await action();
  } finally {
    actionInProgress = false;
  }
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
  view.innerHTML = `
    <section class="hero"><div class="eyebrow">Estratègia · Velocitat · Competició</div>
      <h1>NUMBER <span>CLASH</span>.io</h1>
      <p>Conquereix caselles, suma punts i supera el teu rival. Tens 60 segons. Cada segon compta.</p>
      <div class="row" style="justify-content:center"><button id="create">Crear partida</button><button class="secondary" id="refresh">Actualitzar partides</button></div>
    </section>
    ${notice ? `<div class="notice">${escapeHtml(notice)}</div>` : ""}
    <div class="split">
      <section class="panel"><h2>Compte</h2>
        ${session ? `<p>Has iniciat sessió com <b>${escapeHtml(name())}</b>.</p><button class="secondary" id="logout">Tancar sessió</button>` : `
          <label>Correu electrònic</label><input id="email" type="email" placeholder="tu@exemple.com">
          <label>Contrasenya</label><input id="password" type="password" placeholder="Mínim 6 caràcters">
          <div class="row"><button id="login">Entrar</button><button class="secondary" id="register">Registrar-me</button></div>`}
        <p class="muted">També pots jugar com a convidat en mode demostració.</p>
      </section>
      <section class="panel"><h2>Partides esperant rival</h2><div id="matches" class="list"><div class="empty">Carregant...</div></div></section>
    </div>
    <section class="panel"><h2>Com es juga?</h2><p class="muted">Selecciona una casella buida adjacent al teu territori. Guanyes els punts que indica la casella. Si tens almenys dues caselles pròpies al costat, obtens +2 punts extra.</p></section>`;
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
function renderHistory() {
  view.innerHTML = `
    <div class="row history-heading"><div><div class="eyebrow">Tus resultados</div><h1>Historial</h1></div><button class="secondary" id="history-refresh">Actualizar</button></div>
    ${notice ? `<div class="notice">${escapeHtml(notice)}</div>` : ""}
    <div id="history-list" class="history-list"><div class="empty">Cargando historial...</div></div>`;
  document.querySelector("#history-refresh").onclick = loadHistory;
  loadHistory();
}
async function loadHistory() {
  const list = document.querySelector("#history-list");
  if (!list) return;
  if (!db.isConfigured()) {
    list.innerHTML = '<div class="empty">Configura Supabase para consultar el historial en línea.</div>';
    return;
  }
  try {
    const matches = await db.listFinishedMatches(playerId(), token());
    const playedMatches = matches.filter(match => match.state?.started_at && match.state?.status === "finished");
    list.innerHTML = playedMatches.length ? playedMatches.map(match => {
      const matchState = match.state;
      const ownPlayer = match.player1_id === playerId() ? 1 : 2;
      const opponent = 3 - ownPlayer;
      const winner = matchState.winner ?? getWinner(matchState.scores);
      const result = winner === 0 ? "draw" : winner === ownPlayer ? "win" : "loss";
      const resultText = result === "draw" ? "Empate" : result === "win" ? "Victoria" : "Derrota";
      const leftName = matchState.players?.[match.left_player || matchState.left_player] || "Un jugador";
      const finishText = match.finish_reason === "time" || matchState.finish_reason === "time"
        ? "Finalizada por tiempo"
        : (match.left_player || matchState.left_player)
          ? `${leftName} se retiró`
          : "Partida finalizada";
      const finishedAt = match.finished_at || matchState.finished_at || match.created_at;
      return `<article class="history-card ${result}">
        <div class="history-card-heading"><strong>${resultText}</strong><time>${new Date(finishedAt).toLocaleString()}</time></div>
        <div class="history-score"><span>${escapeHtml(matchState.players?.[ownPlayer] || "Tú")} <b>${matchState.scores?.[ownPlayer] ?? 0}</b></span>
          <span class="history-separator">—</span>
          <span>${escapeHtml(matchState.players?.[opponent] || "Rival")} <b>${matchState.scores?.[opponent] ?? 0}</b></span></div>
        <p>${escapeHtml(finishText)}</p>
      </article>`;
    }).join("") : '<div class="empty">Todavía no tienes partidas finalizadas.</div>';
  } catch (e) {
    list.innerHTML = `<div class="empty">${escapeHtml(e.message)}</div>`;
  }
}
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
function renderLobby() {
  clearInterval(timerId);
  view.innerHTML = `
    <div class="row"><button class="secondary" id="back">← Inici</button></div>
    ${notice ? `<div class="notice">${escapeHtml(notice)}</div>` : ""}
    <section class="panel" style="text-align:center">
      <div class="eyebrow">Partida creada</div>
      <h2>Esperant rival...</h2>
      <p class="muted">La partida començarà quan un jugador s'uneixi des de la llista de partides disponibles.</p>
      <div class="timer">⌛</div>
    </section>`;
  document.querySelector("#back").onclick = () => confirmAction({
    title: "¿Cancelar la sala?",
    message: "La sala se cerrará y ya no aparecerá entre las partidas disponibles.",
    confirmText: "Cancelar partida",
    danger: true
  }, cancelWaitingMatch);
  clearInterval(lobbyTimerId);
  lobbyTimerId = setInterval(checkForOpponent, 2000);
}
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
    const leftPlayerName = state.players?.[state.left_player] || "Un jugador";
    const finishText = state.finish_reason === "time"
      ? "Se ha acabado el tiempo."
      : state.left_player
        ? `${leftPlayerName} se ha retirado.`
        : "La partida ha finalizado.";
    const visibleNotice = finished || !notice.includes("actualizado la partida") ? notice : "";
    view.innerHTML = `
      <div class="row" style="justify-content:space-between"><button class="secondary" id="back">${finished ? "← Inici" : "Sortir i finalitzar"}</button><span class="muted">${demo ? "Mode demostració" : "Partida en línia"} · Jugues amb ${me === 1 ? "blau" : "roig"}</span></div>
      ${visibleNotice ? `<div class="notice${finished ? " result-notice" : ""}" aria-live="polite">${escapeHtml(visibleNotice)}</div>` : ""}
      <div class="hero"><div class="eyebrow">${finished ? "Partida finalitzada" : "Conquesta el tauler"}</div><div class="timer">${finished ? "Final" : `${left}s`}</div></div>
      <div class="scorebar${Date.now() < scorePulseUntil ? " score-pulse" : ""}"><div class="score blue"><span>Jugador blau</span><strong>${state.scores[1]}</strong><small>${escapeHtml(state.players[1] || "Blau")}</small></div>
        <div class="score red"><span>Jugador roig</span><strong>${state.scores[2]}</strong><small>${escapeHtml(state.players[2] || "Roig")}</small></div></div>
      ${finished ? "" : `<div class="board-wrap"><div class="board">${state.board.map(cell => `<button class="cell ${cell.owner === 1 ? "p1" : cell.owner === 2 ? "p2" : ""}" data-cell="${cell.id}" ${winner !== null || cell.owner ? "disabled" : ""}>${cell.value}<small>${cell.owner ? (cell.owner === 1 ? "BLAU" : "ROIG") : ""}</small></button>`).join("")}</div></div>`}
      <div class="panel" style="text-align:center;margin-top:18px">${finished ? `<h2>${winner === 0 ? "Empat!" : winner === me ? "Has guanyat!" : "Ha guanyat el rival!"}</h2><p>Resultat final: ${state.scores[1]} - ${state.scores[2]}</p><p class="muted">${escapeHtml(finishText)}</p><button id="again">Tornar a l'inici</button>` : `<p class="muted">Captura caselles buides que toquen el teu territori. Bonus +2 amb dos veïns propis.</p>`}</div>`;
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
        notice = incoming.state.finish_reason === "time" ? "El temps s'ha acabat. Resultat final:" : "El rival ha sortit. Partida finalitzada:";
        renderGame(currentPlayer, currentDemo);
      } else if (incoming?.state && incoming.state.version > state.version) {
        state = incoming.state;
        currentMatch = { ...currentMatch, ...incoming.state };
        notice = "El rival ha actualitzat la partida.";
        renderGame(currentPlayer, currentDemo);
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
    notice = reason === "time" ? "S'ha acabat el temps. Resultat final:" : "Partida finalitzada perquè un jugador ha sortit.";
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
async function makeMove(player, index, demo) {
  const result = captureCell(state.board, player, index);
  if (!result.ok || isGameOver(state.ends_at)) return;
  notice = "";
  state = { ...state, board: result.board, scores: { ...state.scores, [player]: state.scores[player] + result.points }, version: state.version + 1 };
  currentMatch = state;
  if (demo) {
    // The demo rival makes a simple random legal move to make the local game playable.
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
  } else {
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
