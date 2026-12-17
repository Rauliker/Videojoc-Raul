import { describe, it, expect } from "vitest";
import {
  createBoard, neighbours, canCapture, captureCell, getWinner, isGameOver, isBoardFull,
  GAME_LIMITS, DEFAULT_GAME_OPTIONS, validateGameOptions, getFinishReason, getPlayerTurnsRemaining, applyMove, passExpiredTurn
} from "./game.js";

function makeState(options = {}, overrides = {}) {
  const board = createBoard(4, () => 0).map(cell => ({ ...cell, owner: 0 }));
  board[0].owner = 1;
  board[15].owner = 2;

  return {
    board,
    scores: { 1: 0, 2: 0 },
    moves: { 1: 0, 2: 0 },
    options: validateGameOptions({ gridSize: 4, ...options }),
    status: "playing",
    current_player: 1,
    turns_played: 0,
    turn_started_at: 1000,
    ends_at: 10000,
    version: 0,
    ...overrides
  };
}

describe("game logic", () => {
  it("creates an 8x8 board with valid values and random starting cells", () => {
    const board = createBoard(() => 0.5);
    expect(board).toHaveLength(64);
    expect(board.every(c => c.value === 3)).toBe(true);
    expect(board[32].owner).toBe(1);
    expect(board[31].owner).toBe(2);
  });
  it("places the starting players in two distinct random cells", () => {
    const cases = [
      [0, 0, 1],
      [0.25, 16, 15],
      [0.5, 32, 31],
      [0.999, 63, 62]
    ];

    for (const [randomValue, player1Cell, player2Cell] of cases) {
      const board = createBoard(8, () => randomValue);
      expect(board[player1Cell].owner).toBe(1);
      expect(board[player2Cell].owner).toBe(2);
      expect(board.filter(cell => cell.owner !== 0)).toHaveLength(2);
    }
  });
  it("creates boards with the configured dimensions", () => {
    const board = createBoard(4, () => 0);
    expect(board).toHaveLength(16);
    expect(board[0].owner).toBe(1);
    expect(board[1].owner).toBe(2);
  });
  it("returns only orthogonal neighbours and handles edges", () => {
    expect(neighbours(0)).toEqual([8, 1]);
    expect(neighbours(9)).toEqual([1, 17, 8, 10]);
    expect(neighbours(63)).toEqual([55, 62]);
    expect(neighbours(0, 4)).toEqual([4, 1]);
  });
  it("allows capture only of empty adjacent cells", () => {
    const board = createBoard(() => 0);
    expect(canCapture(board, 1, 8)).toBe(true);
    expect(canCapture(board, 1, 2)).toBe(false);
    expect(canCapture(board, 1, 0)).toBe(false);
    expect(canCapture(board, 7, 8)).toBe(false);
    expect(canCapture([], 1, 1)).toBe(false);
    expect(canCapture(Array.from({ length: 3 }, () => ({ owner: 0 })), 1, 1)).toBe(false);
  });
  it("captures a cell and awards its value", () => {
    const board = createBoard(() => 0);
    const result = captureCell(board, 1, 8);
    expect(result.ok).toBe(true);
    expect(result.points).toBe(1);
    expect(result.board[8].owner).toBe(1);
    expect(board[8].owner).toBe(0);
  });
  it("awards a two-point bonus when two friendly cells touch", () => {
    const board = createBoard(() => 0);
    board[1].owner = 1;
    board[8].owner = 1;
    const result = captureCell(board, 1, 9);
    expect(result.points).toBe(3);
    expect(result.bonus).toBe(2);
  });
  it("rejects invalid moves without changing the board", () => {
    const board = createBoard(() => 0);
    expect(captureCell(board, 1, 63).ok).toBe(false);
    expect(captureCell(board, 1, 63).reason).toBe("invalid-move");
  });
  it("determines winner and draws", () => {
    expect(getWinner({ 1: 5, 2: 3 })).toBe(1);
    expect(getWinner({ 1: 2, 2: 8 })).toBe(2);
    expect(getWinner({ 1: 4, 2: 4 })).toBe(0);
  });
  it("checks the game timer", () => {
    expect(isGameOver(1000, 999)).toBe(false);
    expect(isGameOver(1000, 1000)).toBe(true);
  });
  it("checks whether every board slot has been filled", () => {
    const board = createBoard(() => 0);
    expect(isBoardFull(board)).toBe(false);
    board.forEach(cell => { cell.owner = 1; });
    expect(isBoardFull(board)).toBe(true);
    expect(isBoardFull([])).toBe(false);
    expect(isBoardFull([{}, {}])).toBe(false);
  });
  it("provides defaults and rejects game options outside their limits", () => {
    expect(validateGameOptions({})).toEqual(DEFAULT_GAME_OPTIONS);
    expect(validateGameOptions({
      gridSize: GAME_LIMITS.minGridSize,
      maxDurationSeconds: GAME_LIMITS.maxDurationSeconds,
      maxMovesPerPlayer: GAME_LIMITS.maxMovesPerPlayer,
      mode: "turns",
      turnEndCondition: "max_turns",
      maxTurns: GAME_LIMITS.maxTurns,
      secondsPerTurn: GAME_LIMITS.maxTurnSeconds
    }).gridSize).toBe(GAME_LIMITS.minGridSize);
    expect(() => validateGameOptions({ gridSize: GAME_LIMITS.minGridSize - 1 })).toThrow();
    expect(() => validateGameOptions({ maxDurationSeconds: GAME_LIMITS.maxDurationSeconds + 1 })).toThrow();
    expect(() => validateGameOptions({ maxMovesPerPlayer: 0 })).toThrow();
    expect(() => validateGameOptions({ secondsPerTurn: GAME_LIMITS.minTurnSeconds - 1 })).toThrow();
    expect(() => validateGameOptions({ maxTurns: GAME_LIMITS.maxTurns + 1 })).toThrow();
    expect(() => validateGameOptions({ mode: "unknown" })).toThrow();
    expect(() => validateGameOptions({ turnEndCondition: "unknown" })).toThrow();
  });
  it("finds each configured end condition", () => {
    const timed = makeState({ maxMovesPerPlayer: 1 });
    expect(getFinishReason(timed, 1000)).toBeNull();
    expect(getFinishReason({ ...timed, moves: { 1: 1, 2: 0 } }, 1000)).toBeNull();
    expect(getFinishReason({ ...timed, moves: { 1: 1, 2: 1 } }, 1000)).toBe("moves_limit");
    expect(getFinishReason({ ...timed, ends_at: 999 }, 1000)).toBe("time");
    expect(getFinishReason({ ...timed, board: timed.board.map(cell => ({ ...cell, owner: 1 })) }, 1000)).toBe("board_full");
    expect(getFinishReason({ ...timed, options: undefined }, 1000)).toBeNull();
    const turns = makeState({ mode: "turns", turnEndCondition: "max_turns", maxTurns: 2 });
    expect(getFinishReason({ ...turns, turns_played: 3 }, 1000)).toBeNull();
    expect(getFinishReason({ ...turns, turns_played: 4 }, 1000)).toBe("turn_limit");
    expect(getPlayerTurnsRemaining(turns, 1)).toBe(2);
    expect(getPlayerTurnsRemaining(turns, 2)).toBe(2);
    expect(getPlayerTurnsRemaining({ ...turns, turns_played: 1 }, 1)).toBe(1);
    expect(getPlayerTurnsRemaining({ ...turns, turns_played: 1 }, 2)).toBe(2);
    expect(getPlayerTurnsRemaining({ ...turns, turns_played: 2 }, 1)).toBe(1);
    expect(getPlayerTurnsRemaining({ ...turns, turns_played: 2 }, 2)).toBe(1);
    expect(getPlayerTurnsRemaining(makeState({ mode: "turns" }), 1)).toBeNull();
    expect(getPlayerTurnsRemaining({ ...turns, options: undefined }, 1)).toBeNull();
  });
  it("applies legal moves and enforces move and turn rules", () => {
    const timed = makeState({ maxMovesPerPlayer: 1 });
    const move = applyMove(timed, 1, 1, 2000);
    expect(move.ok).toBe(true);
    expect(move.state.moves[1]).toBe(1);
    expect(move.state.scores[1]).toBe(1);
    expect(move.state.version).toBe(1);
    expect(applyMove({ ...timed, status: "finished" }, 1, 1, 2000).reason).toBe("game-not-active");
    expect(applyMove({ ...timed, ends_at: 1500 }, 1, 1, 2000).reason).toBe("game-finished");
    expect(applyMove({ ...timed, moves: { 1: 1, 2: 0 } }, 1, 1, 2000).reason).toBe("move-limit");
    expect(applyMove(timed, 1, 9, 2000).reason).toBe("invalid-move");
    const legacy = makeState({}, { options: undefined, moves: undefined });
    expect(getFinishReason({ ...legacy, moves: undefined }, 2000)).toBeNull();
    expect(applyMove(legacy, 1, 1, 2000).state.moves[1]).toBe(1);

    const turns = makeState({ mode: "turns" }, { ends_at: 100000 });
    const turnMove = applyMove(turns, 1, 1, 2000);
    expect(turnMove.state.current_player).toBe(2);
    expect(turnMove.state.turns_played).toBe(1);
    expect(turnMove.state.turn_started_at).toBe(2000);
    expect(applyMove(turns, 2, 1, 2000).reason).toBe("not-your-turn");
    expect(applyMove(turns, 1, 1, 16000).reason).toBe("turn-expired");
    const legacyTurn = applyMove(
      makeState({ mode: "turns" }, { ends_at: 100000, turns_played: undefined }),
      1, 1, 2000
    );
    expect(legacyTurn.state.turns_played).toBe(1);
    const finalTurn = applyMove(
      makeState({ mode: "turns", turnEndCondition: "max_turns", maxTurns: 2 }, {
        turns_played: 3, current_player: 2, turn_started_at: 1000, ends_at: 100000
      }),
      2, 14, 2000
    );
    expect(finalTurn.finishReason).toBe("turn_limit");
  });
  it("passes an expired turn and counts it toward the turn limit", () => {
    const timed = makeState();
    expect(passExpiredTurn(timed, 2000).reason).toBe("not-turn-mode");
    expect(passExpiredTurn({ ...timed, options: { mode: "turns" }, status: "finished" }, 20000).reason).toBe("not-turn-mode");
    const turns = makeState({ mode: "turns" }, { ends_at: 100000 });
    expect(passExpiredTurn(turns, 10000).reason).toBe("turn-not-expired");
    const originalBoard = structuredClone(turns.board);
    const originalScores = { ...turns.scores };
    const originalMoves = { ...turns.moves };
    const passed = passExpiredTurn(turns, 16000);
    expect(passed.ok).toBe(true);
    expect(passed.state.current_player).toBe(2);
    expect(passed.state.turns_played).toBe(1);
    expect(getPlayerTurnsRemaining(makeState({ mode: "turns", turnEndCondition: "max_turns", maxTurns: 2 }), 1)).toBe(2);
    expect(getPlayerTurnsRemaining({ ...passed.state, options: { mode: "turns", turnEndCondition: "max_turns", maxTurns: 2 } }, 1)).toBe(1);
    expect(getPlayerTurnsRemaining({ ...passed.state, options: { mode: "turns", turnEndCondition: "max_turns", maxTurns: 2 } }, 2)).toBe(2);
    expect(passed.state.board).toEqual(originalBoard);
    expect(passed.state.scores).toEqual(originalScores);
    expect(passed.state.moves).toEqual(originalMoves);
    const finalTurn = passExpiredTurn(
      makeState({ mode: "turns", turnEndCondition: "max_turns", maxTurns: 2 }, { turns_played: 3, ends_at: 100000 }),
      16000
    );
    expect(finalTurn.finishReason).toBe("turn_limit");
  });
});
