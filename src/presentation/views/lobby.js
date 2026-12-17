import { escapeHtml } from "../escape-html.js";
import { t } from "../i18n.js";

/** Presenta los detalles de la sala solo al anfitrión que la ha creado. */
export function renderLobbyView({ notice, match, roomCode }) {
  return `
    <div class="row"><button class="secondary" id="back">← ${t("Start")}</button></div>
    ${notice ? `<div class="notice">${escapeHtml(notice)}</div>` : ""}
    <section class="panel" style="text-align:center">
      <div class="eyebrow">${t("Match created")}</div>
      <p class="muted">${escapeHtml(match.match_name || t("Match"))}</p>
      <h2>${t("Waiting for a rival...")}</h2>
      <p class="muted">${match.visibility === "private"
        ? t("Share this code only with the person you want to invite:")
        : t("The match will appear in the public list.")}</p>
      ${roomCode ? `<p class="room-code">${escapeHtml(roomCode)}</p>` : ""}
      <div class="timer">⌛</div>
    </section>`;
}
