import { defineConfig } from "vitest/config";
export default defineConfig({
  test: {
    environment: "node",
    coverage: {
      provider: "v8",
      include: ["src/game.js", "src/supabase.js"],
      reporter: ["text", "html"]
    }
  }
});
