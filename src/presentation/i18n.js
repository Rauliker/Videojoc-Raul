const languages = ["va", "es", "en"];
const translations = {
  "Home": ["Inici", "Inicio", "Home"],
  "Language": ["Idioma", "Idioma", "Language"],
  "Match": ["Partida", "Partida", "Match"],
  "A player": ["Un jugador", "Un jugador", "A player"],
  "Player left": ["{name} s'ha retirat", "{name} se retiró", "{name} left"],
  "You": ["Tu", "Tú", "You"],
  "Rival": ["Rival", "Rival", "Rival"],
  "Guest": ["Convidat", "Invitado", "Guest"],
  "Confirmation": ["Confirmació", "Confirmación", "Confirmation"],
  "Enter the 12-character private code.": ["Escriu el codi privat de 12 caràcters.", "Introduce el código privado de 12 caracteres.", "Enter the 12-character private code."],
  "Demo rival": ["Rival (demostració)", "Rival (demo)", "Demo rival"],
  "Match created. Waiting for a rival...": ["Partida creada. Esperant que s'unisca un rival...", "Partida creada. Esperando a que se una un rival...", "Match created. Waiting for a rival..."],
  "Cancel the match?": ["Vols cancel·lar la partida?", "¿Cancelar la partida?", "Cancel the match?"],
  "The room will close and disappear from the available matches.": ["La sala es tancarà i deixarà d'aparéixer entre les partides disponibles.", "La sala se cerrará y dejará de aparecer entre las partidas disponibles.", "The room will close and disappear from the available matches."],
  "Cancel match": ["Cancel·lar partida", "Cancelar partida", "Cancel match"],
  "The match finished because a player left.": ["La partida ha finalitzat perquè un jugador s'ha retirat.", "La partida ha finalizado porque un jugador se ha retirado.", "The match finished because a player left."],
  "Could not save final match. Refresh and try again.": ["No s'ha pogut guardar el final de la partida. Actualitza i torna-ho a provar.", "No se pudo guardar el final de la partida. Actualiza y vuelve a intentarlo.", "Could not save the match result. Refresh and try again."],
  "Could not save final match: {error}": ["No s'ha pogut guardar el final de la partida: {error}", "No se pudo guardar el final de la partida: {error}", "Could not save the match result: {error}"],
  "Play": ["Jugar", "Jugar", "Play"],
  "History": ["Historial", "Historial", "History"],
  "Guest mode": ["Mode convidat", "Modo invitado", "Guest mode"],
  "Number Clash.io · Real-time board game": ["Number Clash.io · Joc de tauler en temps real", "Number Clash.io · Juego de tablero en tiempo real", "Number Clash.io · Real-time board game"],
  "Strategy · Speed · Competition": ["Estratègia · Velocitat · Competició", "Estrategia · Velocidad · Competición", "Strategy · Speed · Competition"],
  "Conquer squares, score points and beat your rival. Configure the rules before starting.": ["Conquereix caselles, suma punts i supera el teu rival. Configura les regles abans de començar.", "Conquista casillas, suma puntos y supera a tu rival. Configura las reglas antes de empezar.", "Conquer squares, score points and beat your rival. Configure the rules before starting."],
  "Create match": ["Crear partida", "Crear partida", "Create match"],
  "Refresh matches": ["Actualitzar partides", "Actualizar partidas", "Refresh matches"],
  "Account": ["Compte", "Cuenta", "Account"],
  "Signed in as": ["Has iniciat sessió com", "Has iniciado sesión como", "Signed in as"],
  "Sign out": ["Tancar sessió", "Cerrar sesión", "Sign out"],
  "Email": ["Correu electrònic", "Correo electrónico", "Email"],
  "Password": ["Contrasenya", "Contraseña", "Password"],
  "Minimum 6 characters": ["Mínim 6 caràcters", "Mínimo 6 caracteres", "Minimum 6 characters"],
  "Sign in": ["Entrar", "Entrar", "Sign in"],
  "Register": ["Registrar-me", "Registrarme", "Register"],
  "You can also play as a guest in demo mode.": ["També pots jugar com a convidat en mode demostració.", "También puedes jugar como invitado en modo demostración.", "You can also play as a guest in demo mode."],
  "Public matches waiting for a rival": ["Partides públiques que esperen rival", "Partidas públicas esperando rival", "Public matches waiting for a rival"],
  "Join with a private code": ["Uneix-te amb un codi privat", "Unirse con código privado", "Join with a private code"],
  "Match code": ["Codi de la partida", "Código de la partida", "Match code"],
  "Join": ["Unir-me", "Unirse", "Join"],
  "How to play?": ["Com es juga?", "¿Cómo se juega?", "How to play?"],
  "Select an empty square next to your territory. You score the value shown. If at least two of your squares are adjacent, you get +2 extra points.": ["Selecciona una casella buida adjacent al teu territori. Guanyes els punts que indica la casella. Si tens almenys dues caselles pròpies al costat, obtens +2 punts extra.", "Selecciona una casilla vacía adyacente a tu territorio. Ganas los puntos que indica la casilla. Si tienes al menos dos casillas propias al lado, obtienes +2 puntos extra.", "Select an empty square next to your territory. You score the value shown. If at least two of your squares are adjacent, you get +2 extra points."],
  "Configure Supabase to see online matches. You can create a demo match.": ["Configura Supabase per a veure partides en línia. Pots crear una partida de demostració.", "Configura Supabase para ver partidas en línea. Puedes crear una partida de demostración.", "Configure Supabase to see online matches. You can create a demo match."],
  "No public matches are waiting.": ["No hi ha partides públiques pendents.", "No hay partidas públicas pendientes.", "No public matches are waiting."],
  "Ranking": ["Classificació", "Clasificación", "Leaderboard"],
  "Top players from recent public matches": ["Millors jugadors de les partides públiques recents", "Mejores jugadores de las partidas públicas recientes", "Top players from recent public matches"],
  "Loading ranking...": ["Carregant la classificació...", "Cargando clasificación...", "Loading ranking..."],
  "No ranked matches yet.": ["Encara no hi ha partides per a la classificació.", "Todavía no hay partidas para la clasificación.", "No ranked matches yet."],
  "Wins": ["Victòries", "Victorias", "Wins"],
  "Matches": ["Partides", "Partidas", "Matches"],
  "Points": ["Punts", "Puntos", "Points"],
  "Configure Supabase to show the online ranking.": ["Configura Supabase per a veure la classificació en línia.", "Configura Supabase para ver la clasificación en línea.", "Configure Supabase to show the online ranking."],
  "New match": ["Nova partida", "Nueva partida", "New match"],
  "Configure the match": ["Configura la partida", "Configura la partida", "Configure the match"],
  "Match name": ["Nom de la partida", "Nombre de la partida", "Match name"],
  "Access": ["Accés", "Acceso", "Access"],
  "Public · listed for everyone": ["Pública · apareix en la llista", "Pública · aparece en la lista", "Public · listed for everyone"],
  "Private · join with a code": ["Privada · s'hi entra amb un codi", "Privada · se entra con un código", "Private · join with a code"],
  "Advanced options": ["Opcions avançades", "Opciones avanzadas", "Advanced options"],
  "Grid side": ["Mida de la quadrícula", "Lado de la cuadrícula", "Grid side"],
  "Maximum match time, seconds": ["Temps màxim de partida, en segons", "Tiempo máximo de partida, en segundos", "Maximum match time, seconds"],
  "Mode": ["Mode", "Modo", "Mode"],
  "Simultaneous": ["Simultani", "Simultáneo", "Simultaneous"],
  "Turns": ["Per torns", "Por turnos", "Turns"],
  "Maximum moves per player": ["Jugades màximes per jugador", "Jugadas máximas por jugador", "Maximum moves per player"],
  "Turn-mode ending": ["Final del mode per torns", "Final del modo por turnos", "Turn-mode ending"],
  "When the board is full": ["En completar el tauler", "Al completar el tablero", "When the board is full"],
  "When both players reach the turn limit": ["Quan els dos jugadors arriben al límit de torns", "Al alcanzar ambos jugadores el límite de turnos", "When both players reach the turn limit"],
  "Maximum turns per player": ["Torns màxims per jugador", "Turnos máximos por jugador", "Maximum turns per player"],
  "Seconds per turn": ["Segons per torn", "Segundos por turno", "Seconds per turn"],
  "Cancel": ["Cancel·lar", "Cancelar", "Cancel"],
  "Create": ["Crear", "Crear", "Create"],
  "Match created": ["Partida creada", "Partida creada", "Match created"],
  "Waiting for a rival...": ["Esperant rival...", "Esperando rival...", "Waiting for a rival..."],
  "Share this code only with the person you want to invite:": ["Comparteix este codi només amb qui vulgues convidar:", "Comparte este código solo con quien quieras invitar:", "Share this code only with the person you want to invite:"],
  "The match will appear in the public list.": ["La partida apareixerà en la llista pública.", "La partida aparecerá en la lista pública.", "The match will appear in the public list."],
  "Your results": ["Els teus resultats", "Tus resultados", "Your results"],
  "Update": ["Actualitzar", "Actualizar", "Update"],
  "Loading history...": ["Carregant l'historial...", "Cargando historial...", "Loading history..."],
  "Draw": ["Empat", "Empate", "Draw"],
  "Victory": ["Victòria", "Victoria", "Victory"],
  "Defeat": ["Derrota", "Derrota", "Defeat"],
  "Finished by time": ["Finalitzada per temps", "Finalizada por tiempo", "Finished by time"],
  "Board full": ["Tauler complet", "Tablero completo", "Board full"],
  "Turn limit reached": ["Límit de torns", "Límite de turnos", "Turn limit reached"],
  "Move limit reached": ["Límit de jugades", "Límite de jugadas", "Move limit reached"],
  "A player left": ["Un jugador s'ha retirat", "Un jugador se retiró", "A player left"],
  "No finished matches yet.": ["Encara no tens partides finalitzades.", "Todavía no tienes partidas finalizadas.", "No finished matches yet."],
  "Game over": ["Final", "Final", "Game over"],
  "Turn of": ["Torn de", "Turno de", "Turn of"],
  "Conquer the board": ["Conquereix el tauler", "Conquista el tablero", "Conquer the board"],
  "Blue player": ["Jugador blau", "Jugador azul", "Blue player"],
  "Red player": ["Jugador roig", "Jugador rojo", "Red player"],
  "Blue": ["BLAU", "AZUL", "BLUE"],
  "Red": ["ROIG", "ROJO", "RED"],
  "moves": ["jugades", "jugadas", "moves"],
  "turns remaining": ["torns restants", "turnos restantes", "turns remaining"],
  "Demo mode": ["Mode demostració", "Modo demostración", "Demo mode"],
  "Online match": ["Partida en línia", "Partida en línea", "Online match"],
  "You play blue": ["Jugues amb blau", "Juegas con azul", "You play blue"],
  "You play red": ["Jugues amb roig", "Juegas con rojo", "You play red"],
  "Game time": ["Temps de partida", "Tiempo de partida", "Game time"],
  "Turn time": ["Temps del torn", "Tiempo del turno", "Turn time"],
  "Capture empty squares next to your territory. +2 bonus with two of your neighbours.": ["Captura caselles buides que toquen el teu territori. Bonus +2 amb dos veïns propis.", "Captura casillas vacías que toquen tu territorio. Bonus +2 con dos vecinos propios.", "Capture empty squares next to your territory. +2 bonus with two of your neighbours."],
  "The maximum number of turns was reached.": ["S'ha arribat al màxim de torns.", "Se alcanzó el máximo de turnos.", "The maximum number of turns was reached."],
  "The game time has ended.": ["S'ha acabat el temps.", "Se acabó el tiempo.", "The game time has ended."],
  "All squares have been filled.": ["S'han omplit totes les caselles.", "Se han rellenado todas las casillas.", "All squares have been filled."],
  "Both players reached their move limit.": ["Els dos jugadors han arribat al màxim de jugades.", "Ambos jugadores alcanzaron su máximo de jugadas.", "Both players reached their move limit."],
  "The rival left. Match finished.": ["El rival s'ha retirat. Partida finalitzada.", "El rival ha salido. Partida finalizada.", "The rival left. Match finished."],
  "Match finished because a player left.": ["Partida finalitzada perquè un jugador s'ha retirat.", "Partida finalizada porque un jugador se ha retirado.", "Match finished because a player left."],
  "The match has finished.": ["La partida ha finalitzat.", "La partida ha finalizado.", "The match has finished."],
  "Start": ["Inici", "Inicio", "Start"],
  "Back and finish": ["Eixir i finalitzar", "Salir y finalizar", "Leave and finish"],
  "Results": ["Resultat final", "Resultado final", "Final result"],
  "You won!": ["Has guanyat!", "¡Has ganado!", "You won!"],
  "The rival won!": ["Ha guanyat el rival!", "¡Ha ganado el rival!", "The rival won!"],
  "Play again": ["Tornar a l'inici", "Volver al inicio", "Back to home"],
  "Game finished": ["Partida finalitzada", "Partida finalizada", "Game finished"],
  "Maximum turns reached. Final result:": ["S'ha arribat al màxim de torns. Resultat final:", "Se alcanzó el máximo de turnos. Resultado final:", "Maximum turns reached. Final result:"],
  "Time is up. Final result:": ["S'ha acabat el temps. Resultat final:", "Se acabó el tiempo. Resultado final:", "Time is up. Final result:"],
  "The board is full. Final result:": ["S'han omplit totes les caselles. Resultat final:", "Se han rellenado todas las casillas. Resultado final:", "The board is full. Final result:"],
  "Both players reached their move limit. Final result:": ["Els dos jugadors han arribat al màxim de jugades. Resultat final:", "Ambos jugadores alcanzaron su máximo de jugadas. Resultado final:", "Both players reached their move limit. Final result:"],
  "The rival has left. Match finished.": ["El rival s'ha retirat. Partida finalitzada.", "El rival ha salido. Partida finalizada.", "The rival has left. Match finished."],
  "The game is over. Final result:": ["La partida ha finalitzat. Resultat final:", "La partida ha finalizado. Resultado final:", "The game is over. Final result:"],
  "The match is finished. Final result:": ["Partida finalitzada. Resultat final:", "Partida finalizada. Resultado final:", "Match finished. Final result:"],
  "Match already finished.": ["La partida ja ha finalitzat.", "La partida ya ha finalizado.", "The match has already finished."],
  "Session closed because it is no longer valid.": ["La sessió s'ha tancat perquè ja no és vàlida.", "La sesión se ha cerrado porque ya no es válida.", "Your session was closed because it is no longer valid."],
  "Session closed.": ["Sessió tancada.", "Sesión cerrada.", "Session closed."],
  "Signed in.": ["Sessió iniciada.", "Sesión iniciada.", "Signed in."],
  "Registration successful and signed in.": ["Registre correcte i sessió iniciada.", "Registro correcto y sesión iniciada.", "Registration successful and signed in."],
  "Registration successful. Check your email to confirm your account, then sign in.": ["Registre correcte. Revisa el correu per a confirmar el compte i després inicia sessió.", "Registro correcto. Revisa el correo para confirmar la cuenta y después inicia sesión.", "Registration successful. Check your email to confirm your account, then sign in."],
  "Session expired. Please sign in again.": ["La sessió ha caducat. Torna a iniciar sessió.", "La sesión ha caducado. Vuelve a iniciar sesión.", "Your session expired. Please sign in again."],
  "The match has ended.": ["La partida ha acabat.", "La partida ha terminado.", "The match has ended."],
  "A match is no longer available with that code.": ["No hi ha cap partida privada disponible amb eixe codi.", "No hay ninguna partida privada disponible con ese código.", "No private match is available with that code."],
  "This match no longer exists.": ["Esta partida ja no existix.", "Esta partida ya no existe.", "This match no longer exists."],
  "This match already has a rival.": ["Esta partida ja té un rival.", "Esta partida ya tiene un rival.", "This match already has a rival."],
  "The match already has a rival or has finished.": ["Esta partida ja té un rival o ha finalitzat.", "Esta partida ya tiene un rival o ha finalizado.", "This match already has a rival or has finished."],
  "Private matches require Supabase configuration.": ["Les partides privades necessiten configurar Supabase.", "Las partidas privadas requieren configurar Supabase.", "Private matches require Supabase configuration."],
  "Write a match name.": ["Escriu un nom per a la partida.", "Escribe un nombre para la partida.", "Enter a match name."],
  "Join this match?": ["Vols unir-te a esta partida?", "¿Unirte a esta partida?", "Join this match?"],
  "Joining starts the match and there is room for only two players.": ["En unir-te començarà la partida i només hi haurà lloc per a dos jugadors.", "Al unirte empezará la partida y solo habrá sitio para dos jugadores.", "Joining starts the match and there is room for only two players."],
  "Join me": ["Unir-me", "Unirme", "Join me"],
  "Leave the match?": ["Vols eixir de la partida?", "¿Salir de la partida?", "Leave the match?"],
  "The match will end for both players and the current result will be saved.": ["La partida acabarà per als dos jugadors i es guardarà el resultat actual.", "La partida terminará para ambos jugadores y se guardará el resultado actual.", "The match will end for both players and the current result will be saved."],
  "Leave and finish": ["Eixir i finalitzar", "Salir y finalizar", "Leave and finish"],
  "The room you created will close if you leave now.": ["Si ixes ara, es tancarà la sala que has creat.", "Si sales ahora, la sala que has creado se cerrará.", "The room you created will close if you leave now."],
  "The match has already ended.": ["La partida ja ha acabat.", "La partida ya ha terminado.", "The match has already ended."],
  "Supabase error": ["Error de Supabase", "Error de Supabase", "Supabase error"]
};

const storedLocale = globalThis.localStorage?.getItem("nc_language");
let locale = languages.includes(storedLocale)
  ? storedLocale
  : "va";

export function getLocale() {
  return locale;
}

export function setLocale(language) {
  if (!languages.includes(language)) throw new Error("Unsupported language.");
  locale = language;
  globalThis.localStorage?.setItem("nc_language", language);
}

export function t(key, values = {}) {
  const index = languages.indexOf(locale);
  const text = translations[key]?.[index] || key;
  return text.replace(/\{(\w+)\}/g, (_, name) => values[name] ?? `{${name}}`);
}

export function applyStaticTranslations(root = document) {
  root.querySelectorAll("[data-i18n]").forEach(element => {
    element.textContent = t(element.dataset.i18n);
  });
  root.querySelectorAll("[data-i18n-placeholder]").forEach(element => {
    element.placeholder = t(element.dataset.i18nPlaceholder);
  });
  root.querySelectorAll("[data-i18n-aria-label]").forEach(element => {
    element.setAttribute("aria-label", t(element.dataset.i18nAriaLabel));
  });
  document.documentElement.lang = locale === "va" ? "ca-ES" : locale;
}
