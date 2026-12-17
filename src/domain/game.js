/**
 * Reglas puras del juego: dimensiones, movimientos válidos, puntuación y final.
 * Este módulo no depende de la interfaz ni del servidor.
 */
export const SIZE = 8;
export const DURATION_SECONDS = 60;
export const GAME_LIMITS = Object.freeze({
  minGridSize: 4,
  maxGridSize: 12,
  minDurationSeconds: 60,
  maxDurationSeconds: 600,
  minMovesPerPlayer: 1,
  maxMovesPerPlayer: 64,
  minTurns: 2,
  maxTurns: 128,
  minTurnSeconds: 5,
  maxTurnSeconds: 120
});
export const DEFAULT_GAME_OPTIONS = Object.freeze({
  gridSize: SIZE,
  maxDurationSeconds: DURATION_SECONDS,
  maxMovesPerPlayer: 20,
  mode: "timed",
  turnEndCondition: "board_full",
  maxTurns: 64,
  secondsPerTurn: 15
});

/** Rechaza opciones fuera de rango antes de crear o iniciar una partida. */
export function validateGameOptions(options) {
  const value = { ...DEFAULT_GAME_OPTIONS, ...options };
  const boundedValues = [
    ["gridSize", GAME_LIMITS.minGridSize, GAME_LIMITS.maxGridSize],
    ["maxDurationSeconds", GAME_LIMITS.minDurationSeconds, GAME_LIMITS.maxDurationSeconds],
    ["maxMovesPerPlayer", GAME_LIMITS.minMovesPerPlayer, GAME_LIMITS.maxMovesPerPlayer],
    ["secondsPerTurn", GAME_LIMITS.minTurnSeconds, GAME_LIMITS.maxTurnSeconds],
    ["maxTurns", GAME_LIMITS.minTurns, GAME_LIMITS.maxTurns]
  ];
  for (const [key, minimum, maximum] of boundedValues) {
    if (!Number.isInteger(value[key]) || value[key] < minimum || value[key] > maximum) {
      throw new Error(`${key} debe estar entre ${minimum} y ${maximum}.`);
    }
  }
  if (!["timed", "turns"].includes(value.mode)) throw new Error("El modo de juego no es válido.");
  if (!["board_full", "max_turns"].includes(value.turnEndCondition)) {
    throw new Error("La condición de finalización por turnos no es válida.");
  }
  return value;
}

/** Crea el tablero inicial; el generador inyectable permite pruebas deterministas. */
export function createBoard(size = SIZE, random = Math.random) {
  if (typeof size === "function") {
    random = size;
    size = SIZE;
  }
  return Array.from({ length: size * size }, (_, index) => ({
    id: index,
    value: 1 + Math.floor(random() * 5),
    owner: index === 0 ? 1 : index === size * size - 1 ? 2 : 0
  }));
}

/** Devuelve los vecinos ortogonales que existen dentro del tablero. */
export function neighbours(index, size = SIZE) {
  const row = Math.floor(index / size);
  const col = index % size;
  return [
    ...(row > 0 ? [index - size] : []),
    ...(row < size - 1 ? [index + size] : []),
    ...(col > 0 ? [index - 1] : []),
    ...(col < size - 1 ? [index + 1] : [])
  ];
}

/** Comprueba que una casilla vacía toque al menos una casilla del jugador. */
export function canCapture(board, player, index) {
  if (!Array.isArray(board) || board.length === 0) return false;
  if (![1, 2].includes(player) || !Number.isInteger(index) || index < 0 || index >= board.length) return false;
  if (board[index].owner !== 0) return false;
  const size = Math.sqrt(board.length);
  if (!Number.isInteger(size)) return false;
  return neighbours(index, size).some(i => board[i].owner === player);
}

/** Captura una casilla sin mutar el tablero original y calcula su puntuación. */
export function captureCell(board, player, index) {
  if (!canCapture(board, player, index)) return { ok: false, board, points: 0, reason: "invalid-move" };
  const adjacentOwned = neighbours(index, Math.sqrt(board.length)).filter(i => board[i].owner === player).length;
  const points = board[index].value + (adjacentOwned >= 2 ? 2 : 0);
  const next = board.map((cell, i) => i === index ? { ...cell, owner: player } : { ...cell });
  return { ok: true, board: next, points, bonus: adjacentOwned >= 2 ? 2 : 0 };
}

/** Devuelve 1 o 2 según la puntuación, o 0 si hay empate. */
export function getWinner(scores) {
  if (scores[1] === scores[2]) return 0;
  return scores[1] > scores[2] ? 1 : 2;
}

/** Indica si el plazo de la partida ha terminado. */
export function isGameOver(endsAt, now = Date.now()) {
  return now >= endsAt;
}

/** Indica si todas las casillas válidas del tablero tienen propietario. */
export function isBoardFull(board) {
  if (!Array.isArray(board) || board.length === 0 || !Number.isInteger(Math.sqrt(board.length))) return false;
  return board.every(cell => cell.owner === 1 || cell.owner === 2);
}

/** Devuelve los turnos que le quedan a cada jugador cuando hay un límite configurado. */
export function getPlayerTurnsRemaining(state, player) {
  const options = validateGameOptions(state.options || DEFAULT_GAME_OPTIONS);
  if (options.mode !== "turns" || options.turnEndCondition !== "max_turns" || ![1, 2].includes(player)) {
    return null;
  }
  const turnsPlayed = state.turns_played || 0;
  const turnsTaken = Math.floor((turnsPlayed + (player === 1 ? 1 : 0)) / 2);
  return Math.max(0, options.maxTurns - turnsTaken);
}

/** Devuelve el motivo de finalización o null mientras la partida siga activa. */
export function getFinishReason(state, now = Date.now()) {
  const options = validateGameOptions(state.options || DEFAULT_GAME_OPTIONS);
  if (isBoardFull(state.board)) return "board_full";
  if (isGameOver(state.ends_at, now)) return "time";
  const moves = state.moves || { 1: 0, 2: 0 };
  if (options.mode === "timed"
    && moves[1] >= options.maxMovesPerPlayer
    && moves[2] >= options.maxMovesPerPlayer) return "moves_limit";
  if (options.mode === "turns"
    && options.turnEndCondition === "max_turns"
    && getPlayerTurnsRemaining(state, 1) === 0
    && getPlayerTurnsRemaining(state, 2) === 0) return "turn_limit";
  return null;
}

/** Aplica una captura y avanza el turno cuando se juega por turnos. */
export function applyMove(state, player, index, now = Date.now()) {
  if (state.status !== "playing") return { ok: false, state, reason: "game-not-active" };
  const options = validateGameOptions(state.options || DEFAULT_GAME_OPTIONS);
  if (getFinishReason(state, now)) return { ok: false, state, reason: "game-finished" };
  if (options.mode === "turns") {
    if (now >= state.turn_started_at + options.secondsPerTurn * 1000) {
      return { ok: false, state, reason: "turn-expired" };
    }
    if (state.current_player !== player) return { ok: false, state, reason: "not-your-turn" };
  } else if ((state.moves?.[player] || 0) >= options.maxMovesPerPlayer) {
    return { ok: false, state, reason: "move-limit" };
  }
  const result = captureCell(state.board, player, index);
  if (!result.ok) return { ok: false, state, reason: "invalid-move" };
  const moves = state.moves || { 1: 0, 2: 0 };
  const next = {
    ...state,
    board: result.board,
    scores: { ...state.scores, [player]: state.scores[player] + result.points },
    moves: { ...moves, [player]: moves[player] + 1 },
    current_player: options.mode === "turns" ? 3 - player : state.current_player,
    turns_played: (state.turns_played || 0) + (options.mode === "turns" ? 1 : 0),
    turn_started_at: options.mode === "turns" ? now : state.turn_started_at,
    version: state.version + 1
  };
  return { ok: true, state: next, finishReason: getFinishReason(next, now) };
}
/** Cambia de jugador al agotarse el tiempo individual sin realizar una jugada. */
export function passExpiredTurn(state, now = Date.now()) {
  if (state.status !== "playing" || state.options?.mode !== "turns") {
    return { ok: false, state, reason: "not-turn-mode" };
  }
  if (now < state.turn_started_at + state.options.secondsPerTurn * 1000) {
    return { ok: false, state, reason: "turn-not-expired" };
  }
  const next = {
    ...state,
    current_player: 3 - state.current_player,
    turns_played: state.turns_played + 1,
    turn_started_at: now,
    version: state.version + 1
  };
  return { ok: true, state: next, finishReason: getFinishReason(next, now) };
}
