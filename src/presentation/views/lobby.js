import { escapeHtml } from "../escape-html.js";

/** Presenta una sala creada que todavía espera a un oponente. */
export function renderLobbyView(notice) {
  return `
    <div class="row"><button class="secondary" id="back">← Inici</button></div>
    ${notice ? `<div class="notice">${escapeHtml(notice)}</div>` : ""}
    <section class="panel" style="text-align:center">
      <div class="eyebrow">Partida creada</div>
      <h2>Esperant rival...</h2>
      <p class="muted">La partida començarà quan un jugador s'uneixi des de la llista de partides disponibles.</p>
      <div class="timer">⌛</div>
    </section>`;
}
