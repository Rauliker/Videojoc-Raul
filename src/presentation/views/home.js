import { escapeHtml } from "../escape-html.js";

/** Construye la vista de inicio; los eventos los conecta la capa de aplicación. */
export function renderHomeView({ notice, session, name }) {
  return `
    <section class="hero"><div class="eyebrow">Estratègia · Velocitat · Competició</div>
      <h1>NUMBER <span>CLASH</span>.io</h1>
      <p>Conquereix caselles, suma punts i supera el teu rival. Tens 60 segons. Cada segon compta.</p>
      <div class="row" style="justify-content:center"><button id="create">Crear partida</button><button class="secondary" id="refresh">Actualitzar partides</button></div>
    </section>
    ${notice ? `<div class="notice">${escapeHtml(notice)}</div>` : ""}
    <div class="split">
      <section class="panel"><h2>Compte</h2>
        ${session ? `<p>Has iniciat sessió com <b>${escapeHtml(name)}</b>.</p><button class="secondary" id="logout">Tancar sessió</button>` : `
          <label>Correu electrònic</label><input id="email" type="email" placeholder="tu@exemple.com">
          <label>Contrasenya</label><input id="password" type="password" placeholder="Mínim 6 caràcters">
          <div class="row"><button id="login">Entrar</button><button class="secondary" id="register">Registrar-me</button></div>`}
        <p class="muted">També pots jugar com a convidat en mode demostració.</p>
      </section>
      <section class="panel"><h2>Partides esperant rival</h2><div id="matches" class="list"><div class="empty">Carregant...</div></div></section>
    </div>
    <section class="panel"><h2>Com es juga?</h2><p class="muted">Selecciona una casella buida adjacent al teu territori. Guanyes els punts que indica la casella. Si tens almenys dues caselles pròpies al costat, obtens +2 punts extra.</p></section>`;
}
