import { escapeHtml } from "../escape-html.js";

/** Presenta el tauler i el resultat actual sense gestionar estat ni connexions. */
export function renderGameView({ state, player, demo, notice, winner, secondsLeft, scorePulseUntil }) {
  const finished = state.status === "finished";
  const leftPlayerName = state.players?.[state.left_player] || "Un jugador";
  const finishText = state.finish_reason === "time"
    ? "Se ha acabado el tiempo."
    : state.finish_reason === "board_full"
      ? "Se han rellenado todas las casillas."
    : state.left_player
      ? `${leftPlayerName} se ha retirado.`
      : "La partida ha finalizado.";
  const visibleNotice = finished || !notice.includes("actualizado la partida") ? notice : "";
  return `
      <div class="row" style="justify-content:space-between"><button class="secondary" id="back">${finished ? "← Inici" : "Sortir i finalitzar"}</button><span class="muted">${demo ? "Mode demostració" : "Partida en línia"} · Jugues amb ${player === 1 ? "blau" : "roig"}</span></div>
      ${visibleNotice ? `<div class="notice${finished ? " result-notice" : ""}" aria-live="polite">${escapeHtml(visibleNotice)}</div>` : ""}
      <div class="hero"><div class="eyebrow">${finished ? "Partida finalitzada" : "Conquesta el tauler"}</div><div class="timer">${finished ? "Final" : `${secondsLeft}s`}</div></div>
      <div class="scorebar${Date.now() < scorePulseUntil ? " score-pulse" : ""}"><div class="score blue"><span>Jugador blau</span><strong>${state.scores[1]}</strong><small>${escapeHtml(state.players[1] || "Blau")}</small></div>
        <div class="score red"><span>Jugador roig</span><strong>${state.scores[2]}</strong><small>${escapeHtml(state.players[2] || "Roig")}</small></div></div>
      ${finished ? "" : `<div class="board-wrap"><div class="board">${state.board.map(cell => `<button class="cell ${cell.owner === 1 ? "p1" : cell.owner === 2 ? "p2" : ""}" data-cell="${cell.id}" ${winner !== null || cell.owner ? "disabled" : ""}>${cell.value}<small>${cell.owner ? (cell.owner === 1 ? "BLAU" : "ROIG") : ""}</small></button>`).join("")}</div></div>`}
      <div class="panel" style="text-align:center;margin-top:18px">${finished ? `<h2>${winner === 0 ? "Empat!" : winner === player ? "Has guanyat!" : "Ha guanyat el rival!"}</h2><p>Resultat final: ${state.scores[1]} - ${state.scores[2]}</p><p class="muted">${escapeHtml(finishText)}</p><button id="again">Tornar a l'inici</button>` : `<p class="muted">Captura caselles buides que toquen el teu territori. Bonus +2 amb dos veïns propis.</p>`}</div>`;
}
