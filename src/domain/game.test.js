import { describe, it, expect } from "vitest";
import { createBoard, neighbours, canCapture, captureCell, getWinner, isGameOver, isBoardFull } from "./game.js";

describe("game logic", () => {
  it("creates an 8x8 board with valid values and starting corners", () => {
    const board = createBoard(() => 0.5);
    expect(board).toHaveLength(64);
    expect(board.every(c => c.value === 3)).toBe(true);
    expect(board[0].owner).toBe(1);
    expect(board[63].owner).toBe(2);
  });
  it("returns only orthogonal neighbours and handles edges", () => {
    expect(neighbours(0)).toEqual([8, 1]);
    expect(neighbours(9)).toEqual([1, 17, 8, 10]);
    expect(neighbours(63)).toEqual([55, 62]);
  });
  it("allows capture only of empty adjacent cells", () => {
    const board = createBoard(() => 0);
    expect(canCapture(board, 1, 1)).toBe(true);
    expect(canCapture(board, 1, 2)).toBe(false);
    expect(canCapture(board, 1, 0)).toBe(false);
    expect(canCapture(board, 7, 1)).toBe(false);
    expect(canCapture([], 1, 1)).toBe(false);
  });
  it("captures a cell and awards its value", () => {
    const board = createBoard(() => 0);
    const result = captureCell(board, 1, 1);
    expect(result.ok).toBe(true);
    expect(result.points).toBe(1);
    expect(result.board[1].owner).toBe(1);
    expect(board[1].owner).toBe(0);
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
  });
});
