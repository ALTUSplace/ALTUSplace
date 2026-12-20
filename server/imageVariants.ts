// Width variants for uploaded photos.
//
// A listing photo is uploaded once, often 2000px wide and 300-400 KB, and every
// card that shows it downloads the whole file: the homepage pulled 4.4 MB in 12
// such files on a phone. The variants here are the same photo at the widths the
// cards actually render, so the browser can pick one.
//
// Keys are derived from the original key by appending `.w<width>.webp`, which
// keeps the original extension in the name so the original can be recovered
// from a variant key alone. `storagePut` appends a random suffix before the
// extension, so an uploaded file cannot land on a variant's key.
//
// Nothing here deletes or rewrites an original: a variant is a new object next
// to it, and removing every variant returns the bucket to exactly what it holds
// before the first one is written.

import sharp from "sharp";

export const VARIANT_WIDTHS = [400, 800, 1600] as const;
export type VariantWidth = (typeof VARIANT_WIDTHS)[number];

export const VARIANT_CONTENT_TYPE = "image/webp";

/** WebP at q72 measured within a couple of KB of q76 on listing photos. */
const VARIANT_QUALITY = 72;

const VARIANT_SUFFIX = /\.w(400|800|1600)\.webp$/;

export function variantKeyFor(originalKey: string, width: number): string {
  return `${originalKey.replace(/^\/+/, "")}.w${width}.webp`;
}

/** The key a variant was made from, or null when this is not a variant key. */
export function originalKeyForVariant(key: string): string | null {
  if (!VARIANT_SUFFIX.test(key)) return null;
  return key.replace(VARIANT_SUFFIX, "");
}

export function isVariantKey(key: string): boolean {
  return VARIANT_SUFFIX.test(key);
}

export function variantWidthOf(key: string): VariantWidth | null {
  const match = VARIANT_SUFFIX.exec(key);
  if (!match) return null;
  return Number(match[1]) as VariantWidth;
}

export type ImageVariant = { width: VariantWidth; key: string; data: Buffer };

/**
 * Build every width that is smaller than the original.
 *
 * A photo narrower than a width is skipped rather than upscaled: the extra
 * object would be larger than the original and softer, so the browser keeps
 * using the original through the proxy's fallback.
 */
export async function buildImageVariants(
  originalKey: string,
  data: Buffer | Uint8Array,
): Promise<ImageVariant[]> {
  const source = Buffer.from(data);
  let sourceWidth = 0;
  try {
    const metadata = await sharp(source).metadata();
    sourceWidth = metadata.width ?? 0;
  } catch {
    // Not a decodable image: no variants, and the original still serves.
    return [];
  }
  if (!sourceWidth) return [];

  const widths = VARIANT_WIDTHS.filter(width => width < sourceWidth);
  const variants: ImageVariant[] = [];
  for (const width of widths) {
    try {
      const encoded = await sharp(source)
        .rotate()
        .resize({ width, withoutEnlargement: true })
        .webp({ quality: VARIANT_QUALITY })
        .toBuffer();
      variants.push({ width, key: variantKeyFor(originalKey, width), data: encoded });
    } catch {
      // One width failing must not cost the others or the upload.
      continue;
    }
  }
  return variants;
}
