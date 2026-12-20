// Writes the width variants of an uploaded photo next to the original.
//
// Kept apart from `imageVariants.ts` so the encoding stays testable without a
// bucket, and apart from the upload procedure so a storage failure here can be
// logged and swallowed in one place: the original is already stored by the time
// this runs, and a missing variant only means the browser gets the full photo.

import { buildImageVariants, type ImageVariant } from "./imageVariants";
import { getStorageObjectBytes, storagePut } from "./storage";
import { logger } from "./_core/logger";

export async function storeImageVariants(
  originalKey: string,
  data: Buffer | Uint8Array,
): Promise<ImageVariant[]> {
  const variants = await buildImageVariants(originalKey, data);
  const stored: ImageVariant[] = [];
  for (const variant of variants) {
    try {
      await storagePut(originalKey, variant.data, "image/webp", {
        keySuffix: `.w${variant.width}.webp`,
      });
      stored.push(variant);
    } catch (err) {
      logger.warn("[imageVariants] variant upload failed", {
        key: variant.key,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }
  return stored;
}

// ---------------------------------------------------------------------------
// On-demand generation for photos uploaded before the variants existed.
//
// The backfill script does the same work offline, but it needs the service key
// and a machine to run on. This makes the first request for a missing variant
// pay for it instead: the proxy asks for one, it is written next to the
// original, and every later request is a plain redirect. Only photos the caller
// was already authorized to read reach this path, so it adds no reach to a
// stranger, and the in-flight map stops a burst of parallel requests from
// encoding the same photo many times.
// ---------------------------------------------------------------------------

const inFlight = new Map<string, Promise<void>>();

export async function ensureImageVariants(originalKey: string): Promise<void> {
  const running = inFlight.get(originalKey);
  if (running) return running;
  const job = (async () => {
    try {
      const bytes = await getStorageObjectBytes(originalKey);
      if (!bytes) return;
      await storeImageVariants(originalKey, bytes);
    } catch (err) {
      logger.warn("[imageVariants] on-demand generation failed", {
        key: originalKey,
        error: err instanceof Error ? err.message : String(err),
      });
    } finally {
      inFlight.delete(originalKey);
    }
  })();
  inFlight.set(originalKey, job);
  return job;
}
