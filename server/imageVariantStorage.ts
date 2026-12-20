// Writes the width variants of an uploaded photo next to the original.
//
// Kept apart from `imageVariants.ts` so the encoding stays testable without a
// bucket, and apart from the upload procedure so a storage failure here can be
// logged and swallowed in one place: the original is already stored by the time
// this runs, and a missing variant only means the browser gets the full photo.

import { buildImageVariants, type ImageVariant } from "./imageVariants";
import { storagePut } from "./storage";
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
