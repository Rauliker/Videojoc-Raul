import { DEFAULT_GAME_OPTIONS, GAME_LIMITS } from "../domain/game.js";
import { escapeHtml } from "./escape-html.js";

/** Recoge el nombre, la privacidad y las reglas iniciales antes de crear la sala. */
export function createMatchDialog(view) {
  const limits = GAME_LIMITS;
  const defaults = DEFAULT_GAME_OPTIONS;
  return ({ creatorName }) => new Promise(resolve => {
    const overlay = document.createElement("div");
    overlay.className = "confirm-backdrop";
    overlay.innerHTML = `
      <form class="confirm-dialog create-match-form" role="dialog" aria-modal="true" aria-labelledby="create-match-title">
        <div class="eyebrow">Nueva partida</div>
        <h2 id="create-match-title">Configura la partida</h2>
        <label for="match-name">Nombre de la partida</label>
        <input id="match-name" name="name" maxlength="50" required value="${escapeHtml(creatorName)}">
        <label for="match-visibility">Acceso</label>
        <select id="match-visibility" name="visibility">
          <option value="public">Pública · aparece en la lista</option>
          <option value="private">Privada · se entra con un código</option>
        </select>
        <details>
          <summary>Opciones avanzadas</summary>
          <div class="advanced-options">
            <label for="grid-size">Lado de la cuadrícula (${limits.minGridSize}–${limits.maxGridSize})</label>
            <input id="grid-size" name="gridSize" type="number" min="${limits.minGridSize}" max="${limits.maxGridSize}" step="1" value="${defaults.gridSize}" required>
            <label for="max-duration">Tiempo máximo de partida, en segundos (${limits.minDurationSeconds}–${limits.maxDurationSeconds})</label>
            <input id="max-duration" name="maxDurationSeconds" type="number" min="${limits.minDurationSeconds}" max="${limits.maxDurationSeconds}" step="1" value="${defaults.maxDurationSeconds}" required>
            <label for="game-mode">Modo</label>
            <select id="game-mode" name="mode">
              <option value="timed">Simultáneo</option>
              <option value="turns">Por turnos</option>
            </select>
            <div data-timed-options>
              <label for="max-moves">Jugadas máximas por jugador (${limits.minMovesPerPlayer}–${limits.maxMovesPerPlayer})</label>
              <input id="max-moves" name="maxMovesPerPlayer" type="number" min="${limits.minMovesPerPlayer}" max="${limits.maxMovesPerPlayer}" step="1" value="${defaults.maxMovesPerPlayer}" required>
            </div>
            <div data-turn-options hidden>
              <label for="turn-end">Final del modo por turnos</label>
              <select id="turn-end" name="turnEndCondition">
                <option value="board_full">Al completar el tablero</option>
                <option value="max_turns">Al alcanzar un máximo de turnos</option>
              </select>
              <div data-max-turns hidden>
                <label for="max-turn-count">Turnos individuales máximos (${limits.minTurns}–${limits.maxTurns})</label>
                <input id="max-turn-count" name="maxTurns" type="number" min="${limits.minTurns}" max="${limits.maxTurns}" step="1" value="${defaults.maxTurns}" required>
              </div>
              <label for="turn-seconds">Segundos por turno (${limits.minTurnSeconds}–${limits.maxTurnSeconds})</label>
              <input id="turn-seconds" name="secondsPerTurn" type="number" min="${limits.minTurnSeconds}" max="${limits.maxTurnSeconds}" step="1" value="${defaults.secondsPerTurn}" required>
            </div>
          </div>
        </details>
        <div class="confirm-actions">
          <button type="button" class="secondary" data-cancel>Cancelar</button>
          <button type="submit" data-confirm>Crear partida</button>
        </div>
      </form>`;
    const form = overlay.querySelector("form");
    const mode = form.elements.mode;
    const turnEnd = form.elements.turnEndCondition;
    const turnOptions = overlay.querySelector("[data-turn-options]");
    const timedOptions = overlay.querySelector("[data-timed-options]");
    const maxTurns = overlay.querySelector("[data-max-turns]");
    const setEnabled = (section, enabled) => {
      section.querySelectorAll("input, select").forEach(control => { control.disabled = !enabled; });
    };
    const updateVisibility = () => {
      const turnsMode = mode.value === "turns";
      turnOptions.hidden = !turnsMode;
      timedOptions.hidden = turnsMode;
      maxTurns.hidden = !turnsMode || turnEnd.value !== "max_turns";
      setEnabled(turnOptions, turnsMode);
      setEnabled(timedOptions, !turnsMode);
      setEnabled(maxTurns, turnsMode && turnEnd.value === "max_turns");
    };
    mode.addEventListener("change", updateVisibility);
    turnEnd.addEventListener("change", updateVisibility);
    updateVisibility();
    const previousFocus = document.activeElement;
    const close = result => {
      overlay.remove();
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus();
      resolve(result);
    };
    overlay.querySelector("[data-cancel]").addEventListener("click", () => close(null));
    overlay.addEventListener("click", event => {
      if (event.target === overlay) close(null);
    });
    overlay.addEventListener("keydown", event => {
      if (event.key === "Escape") {
        event.preventDefault();
        close(null);
      }
    });
    form.addEventListener("submit", event => {
      event.preventDefault();
      if (!form.checkValidity()) {
        overlay.querySelector("details").open = true;
        form.reportValidity();
        return;
      }
      close({
        name: form.elements.name.value.trim(),
        visibility: form.elements.visibility.value,
        options: {
          gridSize: Number(form.elements.gridSize.value),
          maxDurationSeconds: Number(form.elements.maxDurationSeconds.value),
          maxMovesPerPlayer: Number(form.elements.maxMovesPerPlayer.value),
          mode: mode.value,
          turnEndCondition: turnEnd.value,
          maxTurns: Number(form.elements.maxTurns.value),
          secondsPerTurn: Number(form.elements.secondsPerTurn.value)
        }
      });
    });
    view.append(overlay);
    form.elements.name.focus();
  });
}
