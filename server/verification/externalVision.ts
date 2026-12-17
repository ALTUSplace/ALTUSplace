/**
 * The only file in the verifier that sends anything off our server.
 *
 * WHAT LEAVES, EXACTLY
 *   Photo check: the image bytes, base64-encoded, to the same model endpoint the
 *   site already uses for the upload-time image proof (BUILT_IN_FORGE_API_KEY).
 *   No listing title, no agency name, no price, no contact: the prompt asks what
 *   is visible and nothing else, so the model cannot anchor on what the agency
 *   claimed.
 *   RC check: the document bytes. This is a private business document, so it
 *   sits behind its own switch, separate from photos, and is OFF by default.
 *
 * WHAT DOES NOT
 *   Nothing else in `server/verification/` leaves the process. Dimensions, EXIF,
 *   the difference hash, the RC number format, the name normalisation, the
 *   vehicle lexicon and every decision are computed here.
 *
 * FAIL CLOSED
 *   Every function here returns `unavailable` rather than throwing, and the
 *   verifier turns `unavailable` into a hold. The upload-time image check in
 *   `server/imageVerification.ts` accepts with confidence 0 when the model is
 *   not configured; that is fine for a proof-of-upload but it is the wrong
 *   direction for something that publishes without a human, so this module does
 *   not reuse it.
 */
import { invokeLLM } from "../_core/llm";
import { ENV } from "../_core/env";
import { logger } from "../_core/logger";

export const VISION_TIMEOUT_MS = 20_000;

/**
 * Photos: allowed. Kamal decided this on 16 December — a published listing photo
 * is public anyway, so nothing private leaves when we ask a model to judge it.
 * `VERIFIER_EXTERNAL_VISION=off` disables it without a code change, and with it
 * off every submission holds instead of publishing.
 *
 * The RC is NOT here. There is no switch for it, no function for it, and no code
 * path from a document to `invokeLLM`: Kamal ruled that the registre de commerce
 * never leaves our server, so the RC is verified by him, once per agency, and
 * the verifier only reads that approval (see `checkRcDocument`).
 */
export function externalVisionEnabled(): boolean {
  return ENV.verifierExternalVision !== "off" && Boolean(ENV.forgeApiKey);
}

export type PhotoObservation = {
  isPhotograph: boolean;
  isStockLike: boolean;
  isRendering: boolean;
  isAiGenerated: boolean;
  hasWatermark: boolean;
  hasBurnedInContact: boolean;
  hasOtherBranding: boolean;
  vehicleVisible: boolean;
  make: string | null;
  model: string | null;
  bodyType: string | null;
  color: string | null;
  confidence: number;
  reasons: string[];
};

export type PhotoInspection =
  | { status: "inspected"; observation: PhotoObservation }
  | { status: "unavailable"; reason: string };

const photoSchema = {
  name: "listing_photo_screening",
  schema: {
    type: "object",
    additionalProperties: false,
    properties: {
      isPhotograph: { type: "boolean" },
      isStockLike: { type: "boolean" },
      isRendering: { type: "boolean" },
      isAiGenerated: { type: "boolean" },
      hasWatermark: { type: "boolean" },
      hasBurnedInContact: { type: "boolean" },
      hasOtherBranding: { type: "boolean" },
      vehicleVisible: { type: "boolean" },
      make: { type: ["string", "null"] },
      model: { type: ["string", "null"] },
      bodyType: { type: ["string", "null"] },
      color: { type: ["string", "null"] },
      confidence: { type: "number", minimum: 0, maximum: 1 },
      reasons: { type: "array", items: { type: "string" }, maxItems: 4 },
    },
    required: [
      "isPhotograph",
      "isStockLike",
      "isRendering",
      "isAiGenerated",
      "hasWatermark",
      "hasBurnedInContact",
      "hasOtherBranding",
      "vehicleVisible",
      "make",
      "model",
      "bodyType",
      "color",
      "confidence",
      "reasons",
    ],
  },
  strict: true,
} as const;

const PHOTO_SYSTEM_PROMPT =
  "You are a strict photo screener for a Moroccan vehicle and property rental marketplace. " +
  "Judge only what is visible in the pixels. A real listing photo is an ordinary photograph taken with a phone or camera by the agency: " +
  "it shows the actual vehicle or property, with natural lighting, an ordinary background, and imperfections. " +
  "Set isStockLike when the image looks like a manufacturer press photo, a studio shot, a catalogue render or an image lifted from a website " +
  "(seamless background, perfect lighting, reflections retouched, no plate, no clutter, promotional composition). " +
  "Set isRendering for 3D/CGI. Set isAiGenerated when the image shows generated-image artefacts. " +
  "Set hasWatermark for any overlaid logo, tiling or semi-transparent mark. Set hasBurnedInContact when a phone number, price, " +
  "website or agency name is drawn on the image. Set hasOtherBranding when another company's logo or name appears. " +
  "If the vehicle is visible, name its make, model, body type and colour as you actually see them; do not infer them from any text. " +
  "If you cannot see a vehicle, set vehicleVisible false and leave make/model null. " +
  "Confidence is your confidence in this whole assessment. Be conservative: when you are unsure, lower the confidence rather than guessing.";

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

function parseJsonContent(content: unknown): Record<string, unknown> {
  if (typeof content !== "string") throw new Error("vision model returned no text");
  return JSON.parse(content) as Record<string, unknown>;
}

export async function inspectPhoto(input: {
  base64: string;
  mimeType: "image/jpeg" | "image/png" | "image/webp";
}): Promise<PhotoInspection> {
  if (!externalVisionEnabled()) {
    return { status: "unavailable", reason: "external vision is not enabled" };
  }
  try {
    const result = await withTimeout(
      invokeLLM({
        messages: [
          { role: "system", content: PHOTO_SYSTEM_PROMPT },
          {
            role: "user",
            content: [
              { type: "text", text: "Screen this listing photo. Return only the requested JSON." },
              {
                type: "image_url",
                image_url: { url: `data:${input.mimeType};base64,${input.base64}`, detail: "high" },
              },
            ],
          },
        ],
        outputSchema: photoSchema,
        maxTokens: 600,
      }),
      VISION_TIMEOUT_MS,
      "photo screening",
    );
    const raw = parseJsonContent(result.choices[0]?.message?.content);
    const bool = (key: string) => raw[key] === true;
    const text = (key: string) => (typeof raw[key] === "string" ? (raw[key] as string) : null);
    const confidence = Number(raw.confidence);
    return {
      status: "inspected",
      observation: {
        isPhotograph: bool("isPhotograph"),
        isStockLike: bool("isStockLike"),
        isRendering: bool("isRendering"),
        isAiGenerated: bool("isAiGenerated"),
        hasWatermark: bool("hasWatermark"),
        hasBurnedInContact: bool("hasBurnedInContact"),
        hasOtherBranding: bool("hasOtherBranding"),
        vehicleVisible: bool("vehicleVisible"),
        make: text("make"),
        model: text("model"),
        bodyType: text("bodyType"),
        color: text("color"),
        confidence: Number.isFinite(confidence) ? Math.max(0, Math.min(1, confidence)) : 0,
        reasons: Array.isArray(raw.reasons) ? (raw.reasons as unknown[]).filter((r): r is string => typeof r === "string").slice(0, 4) : [],
      },
    };
  } catch (error) {
    logger.warn("[verifier] photo screening unavailable", {
      error: error instanceof Error ? error.message : String(error),
    });
    return { status: "unavailable", reason: "photo screening failed or timed out" };
  }
}
