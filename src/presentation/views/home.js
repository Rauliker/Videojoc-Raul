import { escapeHtml } from "../escape-html.js";
import { t } from "../i18n.js";

/** Construye la vista de inicio; los eventos los conecta la capa de aplicación. */
export function renderHomeView({ notice, session, name }) {
  return `
    <section class="hero"><div class="eyebrow">${t("Strategy · Speed · Competition")}</div>
      <h1>NUMBER <span>CLASH</span>.io</h1>
      <p>${t("Conquer squares, score points and beat your rival. Configure the rules before starting.")}</p>
      <div class="row" style="justify-content:center"><button id="create">${t("Create match")}</button><button class="secondary" id="refresh">${t("Refresh matches")}</button></div>
    </section>
    ${notice ? `<div class="notice">${escapeHtml(notice)}</div>` : ""}
    <div class="split">
      <section class="panel"><h2>${t("Account")}</h2>
        ${session ? `<p>${t("Signed in as")} <b>${escapeHtml(name)}</b>.</p><button class="secondary" id="logout">${t("Sign out")}</button>` : `
          <label>${t("Email")}</label><input id="email" type="email" placeholder="you@example.com">
          <label>${t("Password")}</label><input id="password" type="password" placeholder="${t("Minimum 6 characters")}">
          <div class="row"><button id="login">${t("Sign in")}</button><button class="secondary" id="register">${t("Register")}</button></div>`}
        <p class="muted">${t("You can also play as a guest in demo mode.")}</p>
      </section>
      <section class="panel"><h2>${t("Public matches waiting for a rival")}</h2><div id="matches" class="list"><div class="empty">...</div></div>
        <label for="private-code">${t("Join with a private code")}</label>
        <div class="row"><input id="private-code" maxlength="12" minlength="12" autocomplete="off" autocapitalize="characters" placeholder="${t("Match code")}"><button id="join-private">${t("Join")}</button></div>
      </section>
    </div>
    <section class="panel"><h2>${t("Ranking")}</h2><p class="muted">${t("Top players from recent public matches")}</p>
      <div id="leaderboard" class="list"><div class="empty">${t("Loading ranking...")}</div></div></section>
    <section class="panel"><h2>${t("How to play?")}</h2><p class="muted">${t("Select an empty square next to your territory. You score the value shown. If at least two of your squares are adjacent, you get +2 extra points.")}</p></section>`;
}
