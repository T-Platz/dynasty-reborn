import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  // Relative paths: the page also works in a subfolder, as on GitHub Pages.
  base: "./",
  // Subagents work in copies of the project below .claude/worktrees.
  test: { exclude: [...configDefaults.exclude, "**/.claude/**"] },
});
