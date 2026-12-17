/**
 * The confidentiality rule, enforced structurally rather than by intention.
 *
 * Kamal decided on 16 December that listing photos may go to the external vision
 * model and that the registre de commerce may not. Two rules in one pipeline is
 * fine; two rules that a future change can swap by accident is not. So the shape
 * of the code has to make the difference impossible to lose:
 *
 *   - exactly one file in server/verification may reach the network at all;
 *   - that file may only carry an image, never a document;
 *   - the RC check may not even read the document's bytes.
 *
 * These assertions read the source, which is crude, and they fail loudly the day
 * someone routes an RC through the photo path. That is the point: a review is not
 * a guarantee, and a failing test is.
 */
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const VERIFICATION_DIR = resolve(process.cwd(), "server/verification");

/**
 * Comments are stripped before the "what may leave" assertions: the header of
 * externalVision.ts explains the RC rule in words, and a test that failed on its
 * own explanation would be noise. What matters is the code and the prompt.
 */
function stripComments(text: string): string {
  return text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
}

function sources(): Array<{ name: string; text: string }> {
  return readdirSync(VERIFICATION_DIR)
    .filter((name) => name.endsWith(".ts") && !name.endsWith(".test.ts"))
    .map((name) => ({ name, text: readFileSync(resolve(VERIFICATION_DIR, name), "utf8") }));
}

describe("only one file may leave the server", () => {
  it("keeps every model call in externalVision.ts", () => {
    const calling = sources().filter((source) => source.text.includes("invokeLLM"));
    expect(calling.map((source) => source.name)).toEqual(["externalVision.ts"]);
  });

  it("does not import a model client anywhere else in the verifier", () => {
    const importing = sources().filter(
      (source) => source.name !== "externalVision.ts" && /_core\/llm|openai|anthropic/i.test(source.text),
    );
    expect(importing).toEqual([]);
  });
});

describe("the outbound path may only carry a photo", () => {
  it("never mentions a document, a PDF or the registre", () => {
    const vision = sources().find((source) => source.name === "externalVision.ts");
    expect(vision).toBeDefined();
    const text = stripComments(vision!.text).toLowerCase();
    expect(text).not.toContain("application/pdf");
    expect(text).not.toContain("file_url");
    expect(text).not.toContain("registre");
    expect(text).not.toContain("rc_document");
  });

  it("accepts only the three image types", () => {
    const vision = sources().find((source) => source.name === "externalVision.ts");
    expect(vision!.text).toContain('"image/jpeg" | "image/png" | "image/webp"');
  });
});

describe("the RC check never opens the document", () => {
  it("reads the RC from the database only, so no bytes are loaded", () => {
    const verifier = sources().find((source) => source.name === "listingVerifier.ts");
    expect(verifier).toBeDefined();
    // One call site: inside checkPhotos. If a second appears, something started
    // loading the RC.
    const loads = verifier!.text.match(/deps\.loadMedia\(/g) ?? [];
    expect(loads).toHaveLength(1);
  });

  it("has no document reader module left to call", () => {
    const names = sources().map((source) => source.name);
    expect(names).not.toContain("documentReader.ts");
    expect(sources().every((source) => !source.text.includes("readRcDocument"))).toBe(true);
  });

  it("compares an approval hash rather than reading the paper", () => {
    const verifier = sources().find((source) => source.name === "listingVerifier.ts");
    expect(verifier!.text).toContain("rcApprovalState");
  });
});

describe("what the verifier may write down", () => {
  it("never stores image bytes or a document key in a check", () => {
    for (const source of sources()) {
      if (source.name === "applyDecision.ts" || source.name === "externalVision.ts") continue;
      expect(source.text).not.toMatch(/base64.*detail|detail.*base64/);
    }
  });
});
