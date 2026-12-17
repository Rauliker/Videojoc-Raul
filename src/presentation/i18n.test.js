import { afterEach, describe, expect, it } from "vitest";
import { getLocale, setLocale, t } from "./i18n.js";

afterEach(() => setLocale("va"));

describe("localization", () => {
  it("translates the language selector labels and game timers", () => {
    setLocale("va");
    expect(t("Game time")).toBe("Temps de partida");
    setLocale("es");
    expect(t("Game time")).toBe("Tiempo de partida");
    setLocale("en");
    expect(t("Game time")).toBe("Game time");
    expect(getLocale()).toBe("en");
  });
});
