import { escapeHtml } from "../escape-html.js";
import { canCapture, getPlayerTurnsRemaining } from "../../domain/game.js";

/** Presenta el tauler i el resultat actual sense gestionar estat ni connexions. */
export function renderGameView({ state, player, demo, notice, winner, secondsLeft, scorePulseUntil }) {
  const finished = state.status === "finished";
  const options = state.options || { gridSize: 8, mode: "timed", maxMovesPerPlayer: 64 };
  const turnMode = options.mode === "turns";
  const playerCanMove = turnMode
    ? state.current_player === player
    : (state.moves?.[player] || 0) < options.maxMovesPerPlayer;
  const remainingTurns = player => getPlayerTurnsRemaining(state, player);
  const turnPlayerName = state.players?.[state.current_player] || "Jugador";
  const leftPlayerName = state.players?.[state.left_player] || "Un jugador";
  const finishText = state.finish_reason === "time"
    ? "Se ha acabado el tiempo."
    : state.finish_reason === "board_full"
      ? "Se han rellenado todas las casillas."
      : state.finish_reason === "moves_limit"
        ? "Los dos jugadores han alcanzado su máximo de jugadas."
        : state.finish_reason === "turn_limit"
          ? "Se ha alcanzado el máximo de turnos."
          : state.left_player
            ? `${leftPlayerName} se ha retirado.`
            : "La partida ha finalizado.";
  const visibleNotice = notice;
  return `
      <div class="row" style="justify-content:space-between"><button class="secondary" id="back">${finished ? "← Inici" : "Sortir i finalitzar"}</button><span class="muted">${demo ? "Mode demostració" : "Partida en línia"} · Jugues amb ${player === 1 ? "blau" : "roig"}</span></div>
      ${visibleNotice ? `<div class="notice${finished ? " result-notice" : ""}" aria-live="polite">${escapeHtml(visibleNotice)}</div>` : ""}
      <div class="hero"><div class="eyebrow">${finished ? "Partida finalizada" : turnMode ? `Turno de ${escapeHtml(turnPlayerName)}` : escapeHtml(state.match_name || "Conquista el tablero")}</div><div class="timer">${finished ? "Final" : `${secondsLeft}s`}</div></div>
      <div class="scorebar${Date.now() < scorePulseUntil ? " score-pulse" : ""}"><div class="score blue"><span>Jugador azul</span><strong>${state.scores[1]}</strong><small>${escapeHtml(state.players[1] || "Blau")} · ${state.moves?.[1] || 0} jugadas${remainingTurns(1) === null ? "" : ` · ${remainingTurns(1)} turnos restantes`}</small></div>
        <div class="score red"><span>Jugador roig</span><strong>${state.scores[2]}</strong><small>${escapeHtml(state.players[2] || "Roig")} · ${state.moves?.[2] || 0} jugadas${remainingTurns(2) === null ? "" : ` · ${remainingTurns(2)} turnos restantes`}</small></div></div>
      ${finished ? "" : `<div class="board-wrap"><div class="board" style="grid-template-columns:repeat(${options.gridSize},minmax(0,1fr))">${state.board.map(cell => {
        const legalMove = cell.owner === 0 && canCapture(state.board, player, cell.id);
        return `<button class="cell ${cell.owner === 1 ? "p1" : cell.owner === 2 ? "p2" : ""}" data-cell="${cell.id}" ${winner !== null || !playerCanMove || !legalMove ? "disabled" : ""}>${cell.value}<small>${cell.owner ? (cell.owner === 1 ? "BLAU" : "ROIG") : ""}</small></button>`;
      }).join("")}</div></div>`}
      <div class="panel" style="text-align:center;margin-top:18px">${finished ? `<h2>${winner === 0 ? "Empat!" : winner === player ? "Has guanyat!" : "Ha guanyat el rival!"}</h2><p>Resultat final: ${state.scores[1]} - ${state.scores[2]}</p><p class="muted">${escapeHtml(finishText)}</p><button id="again">Tornar a l'inici</button>` : `<p class="muted">Captura caselles buides que toquen el teu territori. Bonus +2 amb dos veïns propis.</p>`}</div>`;
}
