import "./style.css";
import { createBoard, captureCell, getWinner, isGameOver, DURATION_SECONDS } from "./game.js";
import * as db from "./supabase.js";

const view = document.querySelector("#view");
const userLabel = document.querySelector("#user-label");
let session = JSON.parse(localStorage.getItem("nc_session") || "null");
let currentMatch = null;
let channel = null;
let state = null;
let timerId = null;
let lobbyTimerId = null;
let notice = "";
let currentPlayer = 1;
let currentDemo = false;
const name = () => session?.user?.email?.split("@")[0] || "Convidat";
const token = () => session?.access_token;

function setSession(data) {
  session = data;
  localStorage.setItem("nc_session", JSON.stringify(data));
  userLabel.textContent = name();
}
function render() {
  if (currentMatch && state?.status === "playing") renderGame(currentPlayer, currentDemo);
  else if (currentMatch && state?.status === "waiting") renderLobby();
  else renderHome();
}
function show(message) { notice = message; render(); }
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
}
function home() {
  currentMatch = null;
  state = null;
  if (channel) channel.close();
  channel = null;
  clearInterval(timerId);
  clearInterval(lobbyTimerId);
  lobbyTimerId = null;
  location.hash = "/";
  renderHome();
}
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
  document.querySelector("#create").onclick = createNewMatch;
  document.querySelector("#refresh").onclick = loadMatches;
  document.querySelector("#logout")?.addEventListener("click", () => {
    localStorage.removeItem("nc_session");
    session = null;
    userLabel.textContent = name();
    show("Sessió tancada.");
  });
  document.querySelector("#login")?.addEventListener("click", () => auth("login"));
  document.querySelector("#register")?.addEventListener("click", () => auth("register"));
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
  const list = document.querySelector("#matches");
  if (!list) return;
  if (!db.isConfigured()) {
    list.innerHTML = '<div class="empty">Configura Supabase per veure partides en línia. Pots crear una partida de demostració.</div>';
    return;
  }
  try {
    const matches = await db.listWaitingMatches();
    list.innerHTML = matches.length ? matches.map(m => `<div class="match"><span>${escapeHtml(m.host_name || "Jugador")} · ${new Date(m.created_at).toLocaleTimeString()}</span><button data-join="${escapeHtml(m.id)}">Unir-me</button></div>`).join("") : '<div class="empty">No hi ha partides pendents.</div>';
    list.querySelectorAll("[data-join]").forEach(b => b.onclick = () => joinMatch(b.dataset.join));
  } catch (e) { list.innerHTML = `<div class="empty">${escapeHtml(e.message)}</div>`; }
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
    const row = await db.createMatch({ host_name: name(), status: "waiting", state: initial }, token());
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
  document.querySelector("#back").onclick = home;
  clearInterval(lobbyTimerId);
  lobbyTimerId = setInterval(checkForOpponent, 2000);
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
    if (row.state?.status === "playing") {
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
    await db.updateMatch(id, { status: "playing", state: match }, token());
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
    const winner = left === 0 ? getWinner(state.scores) : null;
    view.innerHTML = `
      <div class="row" style="justify-content:space-between"><button class="secondary" id="back">← Inici</button><span class="muted">${demo ? "Mode demostració" : "Partida en línia"} · Jugues amb ${me === 1 ? "blau" : "roig"}</span></div>
      <div class="hero"><div class="eyebrow">Conquesta el tauler</div><div class="timer">${left}s</div></div>
      <div class="scorebar"><div class="score blue"><span>Jugador blau</span><strong>${state.scores[1]}</strong><small>${escapeHtml(state.players[1] || "Blau")}</small></div>
        <div class="score red"><span>Jugador roig</span><strong>${state.scores[2]}</strong><small>${escapeHtml(state.players[2] || "Roig")}</small></div></div>
      <div class="board-wrap"><div class="board">${state.board.map(cell => `<button class="cell ${cell.owner === 1 ? "p1" : cell.owner === 2 ? "p2" : ""}" data-cell="${cell.id}" ${winner !== null || cell.owner ? "disabled" : ""}>${cell.value}<small>${cell.owner ? (cell.owner === 1 ? "BLAU" : "ROIG") : ""}</small></button>`).join("")}</div></div>
      <div class="panel" style="text-align:center;margin-top:18px">${winner !== null ? `<h2>${winner === 0 ? "Empat!" : winner === me ? "Has guanyat!" : "Ha guanyat el rival!"}</h2><p>Resultat: ${state.scores[1]} - ${state.scores[2]}</p><button id="again">Tornar a l'inici</button>` : `<p class="muted">Captura caselles buides que toquen el teu territori. Bonus +2 amb dos veïns propis.</p>`}</div>`;
    document.querySelector("#back").onclick = home;
    document.querySelector("#again")?.addEventListener("click", home);
    document.querySelectorAll("[data-cell]").forEach(button => button.onclick = () => makeMove(me, Number(button.dataset.cell), demo));
  };
  paint();
  if (channel) channel.close();
  if (!demo && currentMatch.id !== "demo") {
    channel = db.subscribeToMatch(currentMatch.id, incoming => {
      if (incoming?.state && incoming.state.version > state.version) {
        state = incoming.state;
        currentMatch = { ...currentMatch, ...incoming.state };
        paint();
      }
    }, token());
  }
  clearInterval(timerId);
  timerId = setInterval(() => {
    if (state && isGameOver(state.ends_at)) { clearInterval(timerId); paint(); }
    else if (document.querySelector(".timer")) document.querySelector(".timer").textContent = `${Math.max(0, Math.ceil((state.ends_at - Date.now()) / 1000))}s`;
  }, 250);
}
async function makeMove(player, index, demo) {
  const result = captureCell(state.board, player, index);
  if (!result.ok || isGameOver(state.ends_at)) return;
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
function route() {
  if (location.hash.startsWith("#/play")) {
    if (!currentMatch) createNewMatch();
  }
  else { notice = ""; renderHome(); }
}
userLabel.textContent = name();
route();
