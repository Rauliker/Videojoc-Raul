/**
 * Reglas puras del juego: dimensiones, movimientos válidos, puntuación y final.
 * Este módulo no depende de la interfaz ni del servidor.
 */
export const SIZE = 8;
export const DURATION_SECONDS = 60;

/** Crea el tablero inicial; el generador inyectable permite pruebas deterministas. */
export function createBoard(random = Math.random) {
  return Array.from({ length: SIZE * SIZE }, (_, index) => ({
    id: index,
    value: 1 + Math.floor(random() * 5),
    owner: index === 0 ? 1 : index === SIZE * SIZE - 1 ? 2 : 0
  }));
}

/** Devuelve los vecinos ortogonales que existen dentro del tablero. */
export function neighbours(index) {
  const row = Math.floor(index / SIZE);
  const col = index % SIZE;
  return [
    ...(row > 0 ? [index - SIZE] : []),
    ...(row < SIZE - 1 ? [index + SIZE] : []),
    ...(col > 0 ? [index - 1] : []),
    ...(col < SIZE - 1 ? [index + 1] : [])
  ];
}

/** Comprueba que una casilla vacía toque al menos una casilla del jugador. */
export function canCapture(board, player, index) {
  if (!Array.isArray(board) || board.length !== SIZE * SIZE) return false;
  if (![1, 2].includes(player) || !Number.isInteger(index) || index < 0 || index >= board.length) return false;
  if (board[index].owner !== 0) return false;
  return neighbours(index).some(i => board[i].owner === player);
}

/** Captura una casilla sin mutar el tablero original y calcula su puntuación. */
export function captureCell(board, player, index) {
  if (!canCapture(board, player, index)) return { ok: false, board, points: 0, reason: "invalid-move" };
  const adjacentOwned = neighbours(index).filter(i => board[i].owner === player).length;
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

/** Indica si todas las casillas del tablero tienen propietario. */
export function isBoardFull(board) {
  return Array.isArray(board)
    && board.length === SIZE * SIZE
    && board.every(cell => cell.owner === 1 || cell.owner === 2);
}
