import { describe, expect, it } from "vitest";
import { buildLeaderboard, renderLeaderboard } from "./leaderboard.js";
import { setLocale } from "../i18n.js";

const getWinner = scores => scores[1] === scores[2] ? 0 : scores[1] > scores[2] ? 1 : 2;
const finishedMatch = (players, scores, winner) => ({
  state: { status: "finished", players, scores, winner }
});

describe("leaderboard", () => {
  it("ranks public match players by wins, then points, and merges names case-insensitively", () => {
    const ranking = buildLeaderboard([
      finishedMatch({ 1: "Ari", 2: "Biel" }, { 1: 8, 2: 2 }, 1),
      finishedMatch({ 1: "ARI", 2: "Cris" }, { 1: 1, 2: 9 }, 2),
      finishedMatch({ 1: "Biel", 2: "Cris" }, { 1: 6, 2: 6 }),
      { state: { status: "playing", players: { 1: "Dani" }, scores: { 1: 0 } } },
      { state: { status: "finished", players: { 1: "Eli" } } }
    ], getWinner);

    expect(ranking).toEqual([
      { name: "Cris", wins: 1, played: 2, points: 15 },
      { name: "Ari", wins: 1, played: 2, points: 9 },
      { name: "Biel", wins: 0, played: 2, points: 8 }
    ]);
  });

  it("shows a translated empty state and escapes names in ranking rows", () => {
    setLocale("en");
    expect(renderLeaderboard([], getWinner)).toContain("No ranked matches yet.");
    expect(renderLeaderboard([
      finishedMatch({ 1: "<script>", 2: "Player" }, { 1: 3, 2: 1 }, 1)
    ], getWinner)).toContain("&lt;script&gt;");
    setLocale("va");
  });

  it("limits the visible ranking to ten players", () => {
    const matches = Array.from({ length: 12 }, (_, index) =>
      finishedMatch({ 1: `Player ${index}`, 2: `Opponent ${index}` }, { 1: 2, 2: 1 }, 1)
    );
    expect(buildLeaderboard(matches, getWinner)).toHaveLength(10);
  });
});
