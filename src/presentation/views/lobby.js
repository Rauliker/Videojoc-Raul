import { escapeHtml } from "../escape-html.js";

/** Presenta los detalles de la sala solo al anfitrión que la ha creado. */
export function renderLobbyView({ notice, match, roomCode }) {
  return `
    <div class="row"><button class="secondary" id="back">← Inici</button></div>
    ${notice ? `<div class="notice">${escapeHtml(notice)}</div>` : ""}
    <section class="panel" style="text-align:center">
      <div class="eyebrow">Partida creada</div>
      <p class="muted">${escapeHtml(match.match_name || "Partida")}</p>
      <h2>Esperant rival...</h2>
      <p class="muted">${match.visibility === "private"
        ? "Comparte este código solo con quien quieras invitar:"
        : "La partida aparecerá en la lista pública."}</p>
      ${roomCode ? `<p class="room-code">${escapeHtml(roomCode)}</p>` : ""}
      <div class="timer">⌛</div>
    </section>`;
}
