import { describe, expect, it } from "vitest";
import { renderGameView } from "./game.js";
import { createBoard } from "../../domain/game.js";

describe("game view", () => {
  it("shows each player's remaining turns when the per-player limit is active", () => {
    const state = {
      board: createBoard(4, () => 0),
      scores: { 1: 0, 2: 0 },
      moves: { 1: 0, 2: 0 },
      players: { 1: "Azul", 2: "Rojo" },
      options: {
        gridSize: 4,
        mode: "turns",
        turnEndCondition: "max_turns",
        maxTurns: 3,
        secondsPerTurn: 15
      },
      status: "playing",
      current_player: 1,
      turns_played: 1,
      ends_at: Date.now() + 60000,
      turn_started_at: Date.now()
    };

    const html = renderGameView({
      state, player: 1, demo: false, notice: "", winner: null, secondsLeft: 13, gameSecondsLeft: 80, scorePulseUntil: 0
    });

    expect(html).toContain("2 torns restants");
    expect(html).toContain("3 torns restants");
    expect(html).toContain('class="timer timer-game">80s');
    expect(html).toContain('class="timer timer-turn">13s');
  });
});
