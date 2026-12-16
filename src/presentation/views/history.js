import { escapeHtml } from "../escape-html.js";

/** Construye el encabezado y el espacio de resultados del historial. */
export function renderHistoryView(notice) {
  return `
    <div class="row history-heading"><div><div class="eyebrow">Tus resultados</div><h1>Historial</h1></div><button class="secondary" id="history-refresh">Actualizar</button></div>
    ${notice ? `<div class="notice">${escapeHtml(notice)}</div>` : ""}
    <div id="history-list" class="history-list"><div class="empty">Cargando historial...</div></div>`;
}

/** Presenta partidas con su resultado, marcador y motivo de finalización. */
export function renderHistoryMatches(matches, currentPlayerId, getWinner) {
  const playedMatches = matches.filter(match => match.state?.started_at && match.state?.status === "finished");
  return playedMatches.length ? playedMatches.map(match => {
    const matchState = match.state;
    const ownPlayer = match.player1_id === currentPlayerId ? 1 : 2;
    const opponent = 3 - ownPlayer;
    const winner = matchState.winner ?? getWinner(matchState.scores);
    const result = winner === 0 ? "draw" : winner === ownPlayer ? "win" : "loss";
    const resultText = result === "draw" ? "Empate" : result === "win" ? "Victoria" : "Derrota";
    const leftName = matchState.players?.[match.left_player || matchState.left_player] || "Un jugador";
    const finishText = match.finish_reason === "time" || matchState.finish_reason === "time"
      ? "Finalizada por tiempo"
      : match.finish_reason === "board_full" || matchState.finish_reason === "board_full"
        ? "Tablero completo"
        : match.finish_reason === "turn_limit" || matchState.finish_reason === "turn_limit"
          ? "Máximo de turnos"
          : match.finish_reason === "moves_limit" || matchState.finish_reason === "moves_limit"
            ? "Máximo de jugadas"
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
}
