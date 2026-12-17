import {
  applyMove,
  createBoard,
  getFinishReason,
  getWinner,
  passExpiredTurn,
  validateGameOptions
} from "../domain/game.js";

export function validateMatchOptions(options) {
  return validateGameOptions(options);
}

export function createInitialMatchState({ matchName, hostName, hostPlayerName, waitingName, options }) {
  const settings = validateMatchOptions(options);
  return {
    board: createBoard(settings.gridSize),
    scores: { 1: 0, 2: 0 },
    moves: { 1: 0, 2: 0 },
    players: { 1: hostPlayerName, 2: waitingName },
    options: settings,
    match_name: matchName,
    current_player: 1,
    turns_played: 0,
    turn_started_at: null,
    started_at: null,
    ends_at: null,
    status: "waiting",
    version: 0
  };
}

export function startMatchState(matchState, guestName, now = Date.now()) {
  const options = validateMatchOptions(matchState.options);
  return {
    ...matchState,
    players: { ...matchState.players, 2: guestName },
    status: "playing",
    started_at: now,
    ends_at: now + options.maxDurationSeconds * 1000,
    current_player: 1,
    turns_played: 0,
    turn_started_at: options.mode === "turns" ? now : null,
    moves: matchState.moves || { 1: 0, 2: 0 }
  };
}

export function makeGameMove(state, player, index, now = Date.now()) {
  return applyMove(state, player, index, now);
}

export function passGameTurn(state, now = Date.now()) {
  return passExpiredTurn(state, now);
}

export function getGameFinishReason(state, now = Date.now()) {
  return getFinishReason(state, now);
}

export function finishGameState(state, reason, leftPlayer = null, now = Date.now()) {
  return {
    ...state,
    status: "finished",
    finish_reason: reason,
    left_player: leftPlayer,
    finished_at: now,
    winner: getWinner(state.scores)
  };
}

export function getMatchWinner(scores) {
  return getWinner(scores);
}
