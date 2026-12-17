import { escapeHtml } from "../escape-html.js";
import { canCapture, getPlayerTurnsRemaining } from "../../domain/game.js";
import { t } from "../i18n.js";

/** Presenta el tauler i el resultat actual sense gestionar estat ni connexions. */
export function renderGameView({ state, player, demo, notice, winner, secondsLeft, gameSecondsLeft = secondsLeft, scorePulseUntil }) {
  const finished = state.status === "finished";
  const options = state.options || { gridSize: 8, mode: "timed", maxMovesPerPlayer: 64 };
  const turnMode = options.mode === "turns";
  const playerCanMove = turnMode
    ? state.current_player === player
    : (state.moves?.[player] || 0) < options.maxMovesPerPlayer;
  const remainingTurns = player => getPlayerTurnsRemaining(state, player);
  const turnPlayerName = state.players?.[state.current_player] || t("A player");
  const leftPlayerName = state.players?.[state.left_player] || t("A player");
  const finishText = state.finish_reason === "time"
      ? t("The game time has ended.")
    : state.finish_reason === "board_full"
        ? t("All squares have been filled.")
      : state.finish_reason === "moves_limit"
          ? t("Both players reached their move limit.")
        : state.finish_reason === "turn_limit"
            ? t("The maximum number of turns was reached.")
          : state.left_player
              ? t("Player left", { name: leftPlayerName })
              : t("Game finished");
  const visibleNotice = notice;
  return `
        <div class="row" style="justify-content:space-between"><button class="secondary" id="back">${finished ? `← ${t("Start")}` : t("Back and finish")}</button><span class="muted">${demo ? t("Demo mode") : t("Online match")} · ${player === 1 ? t("You play blue") : t("You play red")}</span></div>
      ${visibleNotice ? `<div class="notice${finished ? " result-notice" : ""}" aria-live="polite">${escapeHtml(visibleNotice)}</div>` : ""}
        <div class="hero"><div class="eyebrow">${finished ? t("Game finished") : turnMode ? `${t("Turn of")} ${escapeHtml(turnPlayerName)}` : escapeHtml(state.match_name || t("Conquer the board"))}</div>
          ${finished ? `<div class="timer">${t("Game over")}</div>` : `<div class="game-timers"><div><div class="muted">${t("Game time")}</div><div class="timer timer-game">${gameSecondsLeft}s</div></div>${turnMode ? `<div><div class="muted">${t("Turn time")}</div><div class="timer timer-turn">${secondsLeft}s</div></div>` : ""}</div>`}</div>
        <div class="scorebar${Date.now() < scorePulseUntil ? " score-pulse" : ""}"><div class="score blue"><span>${t("Blue player")}</span><strong>${state.scores[1]}</strong><small>${escapeHtml(state.players[1] || t("Blue player"))} · ${state.moves?.[1] || 0} ${t("moves")}${remainingTurns(1) === null ? "" : ` · ${remainingTurns(1)} ${t("turns remaining")}`}</small></div>
          <div class="score red"><span>${t("Red player")}</span><strong>${state.scores[2]}</strong><small>${escapeHtml(state.players[2] || t("Red player"))} · ${state.moves?.[2] || 0} ${t("moves")}${remainingTurns(2) === null ? "" : ` · ${remainingTurns(2)} ${t("turns remaining")}`}</small></div></div>
      ${finished ? "" : `<div class="board-wrap"><div class="board" style="grid-template-columns:repeat(${options.gridSize},minmax(0,1fr))">${state.board.map(cell => {
        const legalMove = cell.owner === 0 && canCapture(state.board, player, cell.id);
        return `<button class="cell ${cell.owner === 1 ? "p1" : cell.owner === 2 ? "p2" : ""}" data-cell="${cell.id}" ${winner !== null || !playerCanMove || !legalMove ? "disabled" : ""}>${cell.value}<small>${cell.owner ? (cell.owner === 1 ? t("Blue") : t("Red")) : ""}</small></button>`;
      }).join("")}</div></div>`}
      <div class="panel" style="text-align:center;margin-top:18px">${finished ? `<h2>${winner === 0 ? `${t("Draw")}!` : winner === player ? t("You won!") : t("The rival won!")}</h2><p>${t("Results")}: ${state.scores[1]} - ${state.scores[2]}</p><p class="muted">${escapeHtml(finishText)}</p><button id="again">${t("Play again")}</button>` : `<p class="muted">${t("Capture empty squares next to your territory. +2 bonus with two of your neighbours.")}</p>`}</div>`;
}
