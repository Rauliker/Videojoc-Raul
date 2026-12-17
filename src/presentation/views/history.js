import { escapeHtml } from "../escape-html.js";
import { getLocale, t } from "../i18n.js";

/** Construye el encabezado y el espacio de resultados del historial. */
export function renderHistoryView(notice) {
  return `
    <div class="row history-heading"><div><div class="eyebrow">${t("Your results")}</div><h1>${t("History")}</h1></div><button class="secondary" id="history-refresh">${t("Update")}</button></div>
    ${notice ? `<div class="notice">${escapeHtml(notice)}</div>` : ""}
    <div id="history-list" class="history-list"><div class="empty">${t("Loading history...")}</div></div>`;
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
    const resultText = result === "draw" ? t("Draw") : result === "win" ? t("Victory") : t("Defeat");
    const leftName = matchState.players?.[match.left_player || matchState.left_player] || t("A player");
    const finishText = match.finish_reason === "time" || matchState.finish_reason === "time"
      ? t("Finished by time")
      : match.finish_reason === "board_full" || matchState.finish_reason === "board_full"
        ? t("Board full")
        : match.finish_reason === "turn_limit" || matchState.finish_reason === "turn_limit"
          ? t("Turn limit reached")
          : match.finish_reason === "moves_limit" || matchState.finish_reason === "moves_limit"
            ? t("Move limit reached")
            : (match.left_player || matchState.left_player)
              ? t("Player left", { name: leftName })
              : t("Game finished");
    const finishedAt = match.finished_at || matchState.finished_at || match.created_at;
    const dateLocale = getLocale() === "va" ? "ca-ES" : getLocale();
    return `<article class="history-card ${result}">
        <div class="history-card-heading"><strong>${resultText}</strong><time>${new Date(finishedAt).toLocaleString(dateLocale)}</time></div>
        <div class="history-score"><span>${escapeHtml(matchState.players?.[ownPlayer] || t("You"))} <b>${matchState.scores?.[ownPlayer] ?? 0}</b></span>
          <span class="history-separator">—</span>
          <span>${escapeHtml(matchState.players?.[opponent] || t("Rival"))} <b>${matchState.scores?.[opponent] ?? 0}</b></span></div>
        <p>${escapeHtml(finishText)}</p>
      </article>`;
  }).join("") : `<div class="empty">${t("No finished matches yet.")}</div>`;
}
