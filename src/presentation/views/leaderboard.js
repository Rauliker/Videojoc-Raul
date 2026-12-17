import { escapeHtml } from "../escape-html.js";
import { t } from "../i18n.js";

/** Agrupa las victorias y puntos de las partidas públicas recientes por nombre. */
export function buildLeaderboard(matches, getWinner) {
  const players = new Map();
  for (const match of matches) {
    const state = match.state;
    if (state?.status !== "finished" || !state.players || !state.scores) continue;
    const winner = state.winner ?? getWinner(state.scores);
    for (const player of [1, 2]) {
      const name = state.players[player]?.trim();
      if (!name) continue;
      const key = name.toLowerCase();
      const entry = players.get(key) || { name, wins: 0, played: 0, points: 0 };
      entry.played += 1;
      entry.wins += winner === player ? 1 : 0;
      entry.points += state.scores[player] || 0;
      players.set(key, entry);
    }
  }
  return [...players.values()]
    .sort((left, right) => right.wins - left.wins || right.points - left.points || left.name.localeCompare(right.name))
    .slice(0, 10);
}

/** Renderiza las diez primeras posiciones o un mensaje cuando aún no hay datos. */
export function renderLeaderboard(matches, getWinner) {
  const ranking = buildLeaderboard(matches, getWinner);
  if (!ranking.length) return `<div class="empty">${t("No ranked matches yet.")}</div>`;
  return `<ol class="ranking">${ranking.map(player => `<li>
      <strong>${escapeHtml(player.name)}</strong>
      <span>${player.wins} ${t("Wins")} · ${player.played} ${t("Matches")} · ${player.points} ${t("Points")}</span>
    </li>`).join("")}</ol>`;
}
