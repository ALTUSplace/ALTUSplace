#!/usr/bin/env node
/**
 * Generates `shared/legalDocs.ts` from `legal/*.md`.
 *
 * The legal and help pages render from markdown: the client imports the file
 * with Vite's `?raw`, which the server bundle cannot do. Rather than keep a
 * second copy of the text for the server — which is how a browser and a crawler
 * end up reading different words — this writes the same markdown into a
 * TypeScript module the server can import, and
 * `server/legal-docs-mirror.audit.test.ts` fails when the two drift.
 *
 * Run by `pnpm build` before vite, and by hand after editing a document.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");
const DOCS = {
  faq: "legal/faq.md",
  "conditions-utilisation": "legal/conditions-utilisation.md",
  "politique-confidentialite": "legal/politique-confidentialite.md",
  "mentions-legales": "legal/mentions-legales.md",
};

export function splitLanguages(source) {
  const parts = source.split(/<!--\s*lang:([a-z]{2})\s*-->/);
  const out = {};
  for (let i = 1; i < parts.length; i += 2) {
    out[parts[i]] = parts[i + 1].trim();
  }
  return out;
}

function literal(text) {
  return `\`${text.replace(/\\/g, "\\\\").replace(/`/g, "\\`").replace(/\$\{/g, "\\${")}\``;
}

export function generate(root = ROOT) {
  const blocks = Object.entries(DOCS).map(([slug, path]) => {
    const languages = splitLanguages(readFileSync(resolve(root, path), "utf8"));
    const entries = ["ar", "fr", "en"]
      .map((language) => {
        if (!languages[language]) throw new Error(`${path} has no ${language} section`);
        return `    ${language}: ${literal(languages[language])},`;
      })
      .join("\n");
    return `  "${slug}": {\n${entries}\n  },`;
  });
  return `/**
 * The legal and help documents, in three languages, mirrored from legal/*.md.
 *
 * GENERATED FILE — do not edit. Run \`node scripts/build-legal-docs.mjs\` after
 * changing a document in legal/. The markdown is the source; this exists so the
 * server renderer can write the same words a browser reads, because a server
 * bundle cannot use Vite's \`?raw\` import.
 */
export type LegalLanguage = "ar" | "fr" | "en";

export const LEGAL_DOCS: Record<string, Record<LegalLanguage, string>> = {
${blocks.join("\n")}
};

export function legalDocFor(slug: string, language: LegalLanguage = "ar"): string | undefined {
  return LEGAL_DOCS[slug]?.[language];
}
`;
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1].replace(/\\/g, "/")}`).href) {
  const output = generate();
  writeFileSync(resolve(ROOT, "shared/legalDocs.ts"), output, "utf8");
  console.log("[build-legal-docs] wrote shared/legalDocs.ts");
}
