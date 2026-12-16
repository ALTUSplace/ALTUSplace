import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

/**
 * Guard against a class of mistake that no other check catches.
 *
 * Tailwind only generates a utility when a class names both a property and a
 * colour: `text-ink-primary`, `bg-surface-inverse`. Write the token alone
 * (`ink-primary`, `dark:ink-secondary`) and the class silently does nothing -
 * the element keeps whatever colour it inherited, so the page looks plausible,
 * tsc is clean and every test passes. That shipped once; this is the tripwire.
 */

const SRC = path.resolve(process.cwd(), "client/src");
const CSS_PATH = path.join(SRC, "index.css");

/** Properties that take a colour. A bespoke token is only valid after one. */
const COLOUR_PREFIXES = [
  "text-",
  "bg-",
  "border-",
  "border-x-",
  "border-y-",
  "border-t-",
  "border-r-",
  "border-b-",
  "border-l-",
  "ring-",
  "ring-offset-",
  "outline-",
  "divide-",
  "from-",
  "via-",
  "to-",
  "fill-",
  "stroke-",
  "placeholder-",
  "decoration-",
  "shadow-",
  "caret-",
];

/**
 * The bespoke tokens this guard knows about. Deliberately narrow: these are
 * the names Tailwind has no bare form for, so a missing prefix is always a
 * bug. Tailwind's own words (`border`, `ring`, `shadow`, `accent`) are absent
 * because they are valid on their own.
 */
function isBespokeToken(name: string): boolean {
  return name.startsWith("ink-") || name === "surface-inverse";
}

/**
 * Surface names that only exist under `--color-bg-*`, so `bg-surface` is dead
 * and `bg-bg-surface` is the class that works. These are the ones the sweep
 * produced by collapsing hand-written greys onto the surface tokens.
 */
const BG_ALIASES = new Set(["surface", "elevated", "page", "base"]);

/** Colour names the theme actually generates, from `--color-*` in index.css. */
function themeColours(): Set<string> {
  const css = fs.readFileSync(CSS_PATH, "utf8");
  const names = new Set<string>();
  for (const m of css.matchAll(/--color-([a-z0-9-]+)\s*:/g)) names.add(m[1]);
  return names;
}

/** Every whitespace-separated class token in a literal `className="..."`. */
function classTokens(): { file: string; token: string }[] {
  const out: { file: string; token: string }[] = [];
  const className = /className=(?:"([^"]*)"|\{`([^`]*)`\})/g;

  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name !== "node_modules") walk(full);
        continue;
      }
      if (!/\.tsx?$/.test(entry.name)) continue;

      const source = fs.readFileSync(full, "utf8");
      for (const match of source.matchAll(className)) {
        const body = match[1] ?? match[2] ?? "";
        for (const token of body.split(/\s+/)) {
          if (token) out.push({ file: path.relative(SRC, full), token });
        }
      }
    }
  };

  walk(SRC);
  return out;
}

/** Strip variants (`dark:`, `md:`, `data-[x]:`) and a trailing `/opacity`. */
function baseOf(token: string): string | null {
  // Arbitrary values and interpolations are the browser's job, not this test's.
  if (token.includes("[") || token.includes("$")) return null;
  const tail = token.slice(token.lastIndexOf(":") + 1);
  const slash = tail.indexOf("/");
  // A template literal can end a token mid-string (`..."}`), so trim to the
  // characters a class name is made of.
  const base = (slash === -1 ? tail : tail.slice(0, slash)).replace(
    /[^a-z0-9-]+$/,
    "",
  );
  return base.replace(/^[^a-z]+/, "");
}

export function tokenClassProblems(
  tokens: { file: string; token: string }[],
  colours: Set<string>,
): string[] {
  const problems: string[] = [];
  for (const { file, token } of tokens) {
    const base = baseOf(token);
    if (!base) continue;

    const prefix = COLOUR_PREFIXES.find((p) => base.startsWith(p));
    if (prefix) {
      const colour = base.slice(prefix.length);
      if (prefix === "bg-" && BG_ALIASES.has(colour)) {
        problems.push(
          `${file}: "${token}" - the token is --color-bg-${colour}, so the class is bg-bg-${colour}`,
        );
        continue;
      }
      // A bespoke token that the theme does not define generates nothing.
      if (isBespokeToken(colour) && !colours.has(colour)) {
        problems.push(`${file}: "${token}" - --color-${colour} is not defined`);
      }
      continue;
    }

    if (BG_ALIASES.has(base) && colours.has(`bg-${base}`)) {
      problems.push(
        `${file}: "${token}" - bare surface token, needs bg-bg-${base}`,
      );
      continue;
    }

    // The token alone, with no property in front of it, generates nothing.
    if (isBespokeToken(base) && colours.has(base)) {
      problems.push(
        `${file}: "${token}" - bare token, needs a prefix such as text-${base}`,
      );
    }
  }
  return problems;
}

describe("design token classes", () => {
  const colours = themeColours();

  it("finds the theme's bespoke tokens", () => {
    expect(colours.has("ink-primary")).toBe(true);
    expect(colours.has("surface-inverse")).toBe(true);
  });

  it("uses every bespoke token with a prefix Tailwind generates", () => {
    expect(tokenClassProblems(classTokens(), colours)).toEqual([]);
  });

  it("catches the mistakes it exists for", () => {
    const problems = tokenClassProblems(
      [
        { file: "a.tsx", token: "ink-primary" },
        { file: "a.tsx", token: "dark:ink-secondary" },
        { file: "a.tsx", token: "hover:placeholder:ink-tertiary/60" },
        { file: "a.tsx", token: "surface-inverse" },
        { file: "a.tsx", token: "text-ink-quaternary" },
        { file: "a.tsx", token: "dark:bg-elevated" },
        // These are correct and must stay quiet.
        { file: "b.tsx", token: "text-ink-primary" },
        { file: "b.tsx", token: "dark:bg-surface-inverse" },
        { file: "b.tsx", token: "dark:bg-bg-elevated" },
        { file: "b.tsx", token: "bg-muted" },
        { file: "b.tsx", token: "border-default" },
        { file: "b.tsx", token: "text-[#1C1C1E]" },
      ],
      colours,
    );

    expect(problems).toHaveLength(6);
    expect(problems.join("\n")).toContain('"dark:ink-secondary"');
    expect(problems.join("\n")).toContain("text-ink-quaternary");
    expect(problems.join("\n")).toContain("bg-bg-elevated");
  });
});
