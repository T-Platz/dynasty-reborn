import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  // Relative paths: the page also works in a subfolder, as on GitHub Pages.
  base: "./",
  test: {
    // Subagents work in copies of the project below .claude/worktrees.
    exclude: [...configDefaults.exclude, "**/.claude/**"],
    // They also keep the machine busy, and then a test takes much longer than usual.
    testTimeout: 20_000,
  },
});
