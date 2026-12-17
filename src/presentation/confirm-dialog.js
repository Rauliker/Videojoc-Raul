import { escapeHtml } from "./escape-html.js";
import { t } from "./i18n.js";

/** Crea la acción de confirmación modal usada por los flujos destructivos. */
export function createConfirmAction(view) {
  let confirmationOpen = false;
  let actionInProgress = false;

  function askConfirmation({ title, message, confirmText, cancelText = t("Cancel"), danger = false }) {
    if (confirmationOpen) return Promise.resolve(false);
    confirmationOpen = true;
    return new Promise(resolve => {
      const previousFocus = document.activeElement;
      const overlay = document.createElement("div");
      overlay.className = "confirm-backdrop";
      overlay.innerHTML = `
        <section class="confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-message" tabindex="-1">
          <div class="eyebrow">${t("Confirmation")}</div>
          <h2 id="confirm-title">${escapeHtml(title)}</h2>
          <p id="confirm-message">${escapeHtml(message)}</p>
          <div class="confirm-actions">
            <button type="button" class="secondary" data-cancel>${escapeHtml(cancelText)}</button>
            <button type="button" class="${danger ? "danger" : ""}" data-confirm>${escapeHtml(confirmText)}</button>
          </div>
        </section>`;
      const cancelButton = overlay.querySelector("[data-cancel]");
      const confirmButton = overlay.querySelector("[data-confirm]");
      let resolved = false;
      const close = confirmed => {
        if (resolved) return;
        resolved = true;
        confirmationOpen = false;
        overlay.remove();
        if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus();
        resolve(confirmed);
      };
      cancelButton.addEventListener("click", () => close(false));
      confirmButton.addEventListener("click", () => close(true));
      overlay.addEventListener("click", event => {
        if (event.target === overlay) close(false);
      });
      overlay.addEventListener("keydown", event => {
        if (event.key === "Escape") {
          event.preventDefault();
          close(false);
        }
        if (event.key === "Tab") {
          const backwards = event.shiftKey && document.activeElement === cancelButton;
          const forwards = !event.shiftKey && document.activeElement === confirmButton;
          if (backwards) {
            event.preventDefault();
            confirmButton.focus();
          } else if (forwards) {
            event.preventDefault();
            cancelButton.focus();
          }
        }
      });
      view.append(overlay);
      cancelButton.focus();
    });
  }

  return async function confirmAction(options, action) {
    if (actionInProgress) return;
    if (!await askConfirmation(options)) return;
    actionInProgress = true;
    try {
      await action();
    } finally {
      actionInProgress = false;
    }
  };
}
