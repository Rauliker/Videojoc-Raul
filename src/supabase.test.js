import { describe, it, expect, vi, afterEach } from "vitest";
import { isConfigured, signIn, signUp, listWaitingMatches, createMatch, fetchMatch, updateMatch } from "./supabase.js";

afterEach(() => vi.restoreAllMocks());

describe("Supabase communication adapter", () => {
  it("reports missing configuration", () => {
    expect(isConfigured()).toBe(false);
  });
  it("fails clearly when auth is attempted without configuration", async () => {
    await expect(signIn("a@b.com", "secret")).rejects.toThrow("Configura Supabase");
    await expect(signUp("a@b.com", "secret")).rejects.toThrow("Configura Supabase");
  });
  it("rejects database calls without configuration", async () => {
    await expect(listWaitingMatches()).rejects.toThrow("Configura Supabase");
    await expect(createMatch({}, "")).rejects.toThrow("Configura Supabase");
    await expect(fetchMatch("id", "")).rejects.toThrow("Configura Supabase");
    await expect(updateMatch("id", {}, "")).rejects.toThrow("Configura Supabase");
  });
});
