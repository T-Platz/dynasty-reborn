// Guards the rule of the architecture: the economy and what it builds on are pure.
import { parseAst } from "vite";
import { describe, expect, it } from "vitest";

/** From top to bottom: each part may import only from itself and the parts above it. */
const PARTS = ["data", "grid", "island", "economy", "sim"];

/** The browser, the clock and storage. */
const FORBIDDEN = new Set([
  "Date", "performance", "setTimeout", "setInterval", "requestAnimationFrame",
  "window", "document", "navigator", "globalThis", "self",
  "localStorage", "sessionStorage", "indexedDB", "crypto",
]);

const files = import.meta.glob<string>("./{data,grid,island,economy,sim}/**/*.ts", {
  query: "?raw",
  import: "default",
  eager: true,
});

interface Node {
  type: string;
  computed?: boolean;
  [field: string]: unknown;
}

/** What a file, given relative to `src`, does that a pure part may not do. */
function breaks(path: string, code: string): string[] {
  const found: string[] = [];
  const rank = PARTS.indexOf(path.split("/")[1]!);

  function checkImport(source: unknown) {
    const name = (source as Node).value;
    if (typeof name === "string" && name.startsWith(".")) {
      const [, top, part = ""] = new URL(name, `file:///src/${path.slice(2)}`).pathname.split("/");
      const other = PARTS.indexOf(part);
      if (top === "src" && other >= 0 && other <= rank) return;
    }
    found.push(`imports ${String(name)}`);
  }

  function visit(value: unknown) {
    if (Array.isArray(value)) value.forEach(visit);
    if (typeof value !== "object" || value === null || Array.isArray(value)) return;
    const node = value as Node;
    if (/^(Import|Export|TSImportType)/.test(node.type) && node.source) checkImport(node.source);
    if (node.type === "Identifier" && FORBIDDEN.has(node.name as string)) found.push(`uses ${node.name as string}`);
    if (node.type === "MemberExpression") {
      const object = node.object as Node;
      const property = node.property as Node;
      if (object.name === "Math" && (property.name ?? property.value) === "random") found.push("uses Math.random");
    }
    for (const [field, child] of Object.entries(node)) {
      // A name behind a dot or before a colon is not the global of the same name.
      if ((field === "property" || field === "key") && !node.computed) continue;
      visit(child);
    }
  }

  visit(parseAst(code, { lang: "ts" }));
  return found;
}

describe("pure parts", () => {
  it("import only pure parts above them and use no browser, clock or chance", () => {
    const sources = Object.entries(files).filter(([path]) => !path.endsWith(".test.ts"));
    expect(sources.length).toBeGreaterThan(0);
    const found = sources.flatMap(([path, code]) => breaks(path, code).map(what => `${path} ${what}`));
    expect(found).toEqual([]);
  });

  it("notices every way of breaking the rule", () => {
    const wrong = [
      'import * as THREE from "three";',
      'import type { Game } from "../game/game";',
      'export { panel } from "../ui/panel";',
      'export * from "../view/view";',
      'const view = import("../view/view");',
      'let mesh: import("three").Mesh;',
      'import "../main";',
      'import { run } from "../sim/run";', // below the economy
      "const now = Date.now();",
      "const dice = Math.random();",
      "window.alert();",
      "const title = document.title;",
      'localStorage.setItem("a", "b");',
    ];
    for (const line of wrong) expect(breaks("./economy/example.ts", line), line).toHaveLength(1);
  });

  it("lets pure code pass", () => {
    const fine = `
      // Date, window and document may be named in comments and texts.
      import { hexKey } from "../grid/hex";
      import type { Run } from "./types";
      export const text = "Math.random in a window";
      export const share = Math.round(run.document + { window: 1 }.window);
    `;
    expect(breaks("./economy/example.ts", fine)).toEqual([]);
  });
});
