const UNSPLASH_HOST = "images.unsplash.com";

function setParam(url: URL, key: string, value: string) {
  url.searchParams.set(key, value);
}

/**
 * Optimizes supported remote images without breaking user-uploaded or data URLs.
 * Unsplash's `auto=format` negotiates AVIF/WebP from the browser Accept header.
 * Other hosts are preserved because arbitrary transformations may invalidate URLs.
 */
export function optimizeImageUrl(
  source: string | null | undefined,
  options: { width?: number; quality?: number; fit?: "crop" | "clip" | "max" } = {},
): string | undefined {
  if (!source) return undefined;
  if (source.startsWith("data:") || source.startsWith("blob:")) return source;

  try {
    const url = new URL(source, window.location.origin);
    if (url.hostname !== UNSPLASH_HOST) return source;

    setParam(url, "auto", "format");
    setParam(url, "fit", options.fit ?? "crop");
    setParam(url, "q", String(options.quality ?? CARD_IMAGE_QUALITY));
    if (options.width) setParam(url, "w", String(options.width));

    return url.toString();
  } catch {
    return source;
  }
}

/**
 * Candidate widths for a remote image.
 *
 * A card renders at about a third of the viewport, so on a phone at dpr 3 the
 * browser was choosing the 1280 candidate — 4.19 MB of Unsplash on the mobile
 * homepage. The top candidate for a card is 960; the gallery keeps 1280 because
 * it fills the screen and a soft photo there is the one place the trade is not
 * worth it.
 */
export const imageSrcSetWidths = {
  card: [320, 640, 800],
  gallery: [320, 640, 960, 1280],
} as const;

/**
 * JPEG quality asked of Unsplash for a card image.
 *
 * Measured on a real card photo at 960w: q76 79,145 B, q68 72,304 B, q62
 * 70,499 B. At the 800w candidate the same photo is 53,556 B at q68, so the
 * width does most of the work and the quality drop is what makes the top
 * candidate affordable on a phone without it going visibly soft.
 */
export const CARD_IMAGE_QUALITY = 68;

export function imageSrcSet(
  source: string | null | undefined,
  widths: readonly number[] = imageSrcSetWidths.gallery,
) {
  if (!source || !source.includes(UNSPLASH_HOST)) return undefined;
  return widths
    .map((width) => `${optimizeImageUrl(source, { width })} ${width}w`)
    .join(", ");
}

export const imageSizes = {
  card: "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw",
  hero: "(max-width: 768px) 100vw, 50vw",
  thumb: "96px",
} as const;

/**
 * Width variants of an uploaded storage photo.
 *
 * The server writes `<key>.w400.webp`, `.w800.webp` and `.w1600.webp` next to
 * the original, and the storage proxy serves the variant when it exists and the
 * original when it does not — so offering all three is safe for a photo
 * uploaded before the variants existed.
 */
export const storageVariantWidths = [400, 800, 1600] as const;

const STORAGE_PREFIX = "/storage/";
const VARIANT_SUFFIX = /\.w(400|800|1600)\.webp$/;

export function storageSrcSet(source: string | null | undefined): string | undefined {
  if (!source) return undefined;
  const at = source.indexOf(STORAGE_PREFIX);
  if (at === -1) return undefined;
  const path = source.slice(at + STORAGE_PREFIX.length).split("?")[0];
  if (VARIANT_SUFFIX.test(path)) return undefined;
  const base = source.slice(0, at + STORAGE_PREFIX.length) + path;
  return storageVariantWidths.map((width) => `${base}.w${width}.webp ${width}w`).join(", ");
}
