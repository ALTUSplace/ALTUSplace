import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  VARIANT_WIDTHS,
  buildImageVariants,
  isVariantKey,
  originalKeyForVariant,
  variantKeyFor,
  variantWidthOf,
} from "./imageVariants";

/**
 * Listing photos were served at whatever size they were uploaded: the homepage
 * pulled 4.4 MB in 12 files on a phone. The variants are the same photo at the
 * widths the cards render, and these assertions are about the three things that
 * make them safe: an original is never touched, a variant key cannot be reached
 * by an upload, and a photo without variants still serves.
 */

const root = join(import.meta.dirname, "..");
const read = (relativePath: string) => readFileSync(join(root, relativePath), "utf8");

describe("image width variants", () => {
  it("derives a variant key from the original and back again", () => {
    const original = "users/2/listings/1734-fiat-500_ab12cd34.jpg";
    const variant = variantKeyFor(original, 800);
    expect(variant).toBe("users/2/listings/1734-fiat-500_ab12cd34.jpg.w800.webp");
    expect(originalKeyForVariant(variant)).toBe(original);
    expect(variantWidthOf(variant)).toBe(800);
    expect(isVariantKey(original)).toBe(false);
    expect(originalKeyForVariant(original)).toBeNull();
  });

  it("cannot be reached by an upload, because uploads get a random suffix", () => {
    // storagePut appends `_<8 hex>` before the extension, so a user-supplied
    // name ending in `.w400.webp` becomes `..._ab12cd34.webp` and can never
    // land on a variant key.
    const upload = "users/2/listings/1734-evil.jpg.w400_ab12cd34.webp";
    expect(isVariantKey(upload)).toBe(false);
  });

  it("skips a width at or above the photo's own width instead of upscaling", async () => {
    const sharp = (await import("sharp")).default;
    const wide = await sharp({ create: { width: 1000, height: 700, channels: 3, background: "#888" } }).jpeg().toBuffer();
    const variants = await buildImageVariants("users/2/listings/x_ab12cd34.jpg", wide);
    expect(variants.map(v => v.width)).toEqual([400, 800]);
    const narrow = await sharp({ create: { width: 300, height: 200, channels: 3, background: "#888" } }).jpeg().toBuffer();
    expect(await buildImageVariants("users/2/listings/y_ab12cd34.jpg", narrow)).toEqual([]);
  });

  it("encodes a variant smaller than the original", async () => {
    const sharp = (await import("sharp")).default;
    const photo = await sharp({ create: { width: 2000, height: 1500, channels: 3, background: "#446688" } })
      .jpeg({ quality: 95 })
      .toBuffer();
    const variants = await buildImageVariants("users/2/listings/z_ab12cd34.jpg", photo);
    expect(variants.map(v => v.width)).toEqual([...VARIANT_WIDTHS]);
    for (const variant of variants) {
      const meta = await sharp(variant.data).metadata();
      expect(meta.width).toBe(variant.width);
      expect(meta.format).toBe("webp");
    }
  });

  it("serves a photo that has no variants yet", () => {
    const proxy = read("server/_core/storageProxy.ts");
    // The fallback is the whole reason the client may ask for a variant that
    // does not exist: a photo uploaded before the variants existed still works.
    expect(proxy).toContain("await variantExists(key)");
    expect(proxy).toContain("let servedKey = authorizedKey;");
    // Authorization runs on the original key, so a variant cannot widen access.
    expect(proxy).toContain("const authorizedKey = variantOf ?? key;");
  });

  it("never makes a private document cacheable", () => {
    const proxy = read("server/_core/storageProxy.ts");
    const fn = proxy.slice(proxy.indexOf("function isCacheableImageKey"));
    const body = fn.slice(0, fn.indexOf("\n}\n"));
    expect(body).toContain("matchesAny(key, SELF_OR_ADMIN_KEY_PATTERNS)) return false");
    expect(body).toContain("matchesAny(key, AUTHENTICATED_KEY_PATTERNS)) return false");
    expect(proxy).toContain('cacheable ? "public, max-age=3600, stale-while-revalidate=86400" : "no-store"');
  });

  it("writes variants next to the original on upload, and never touches it", () => {
    const routers = read("server/routers.ts");
    expect(routers).toContain("storeImageVariants(uploaded.key, watermarked.data)");
    const storage = read("server/imageVariantStorage.ts");
    expect(storage).toContain('keySuffix: `.w${variant.width}.webp`');
    // A failure to write a variant is logged, not thrown: the original is
    // already stored and the upload must not fail because of a thumbnail.
    expect(storage).toContain("logger.warn");
  });
});

describe("variants for photos uploaded before the variants existed", () => {
  it("builds them on the first request, once, and only for a cacheable photo", () => {
    const proxy = read("server/_core/storageProxy.ts");
    expect(proxy).toContain("await ensureImageVariants(authorizedKey)");
    // The on-demand path must not run for a private key: it is guarded by the
    // same predicate that decides cacheability, which excludes KYC and
    // contracts, so a private document never gains derived objects.
    expect(proxy).toContain("isCacheableImageKey(authorizedKey)");
    const storage = read("server/imageVariantStorage.ts");
    // One encode per key even under parallel requests.
    expect(storage).toContain("const inFlight = new Map<string, Promise<void>>()");
    expect(storage).toContain("if (running) return running;");
  });

  it("serves the original when generation fails", () => {
    const storage = read("server/imageVariantStorage.ts");
    expect(storage).toContain("logger.warn");
    const proxy = read("server/_core/storageProxy.ts");
    expect(proxy).toContain("servedKey = (await bestVariantKey(authorizedKey, wanted)) ?? authorizedKey;");
  });
});

describe("the variant cascade", () => {
  it("serves the widest variant no wider than the one asked for", () => {
    const proxy = read("server/_core/storageProxy.ts");
    expect(proxy).toContain("async function bestVariantKey(");
    expect(proxy).toContain("width <= wanted");
    expect(proxy).toContain("(a, b) => b - a");
    // No variants at all still answers with the original.
    expect(proxy).toContain("?? authorizedKey");
  });

  it("caps a card's remote srcset at 800 and keeps 1280 for a gallery", () => {
    const imageUrl = read("client/src/lib/imageUrl.ts");
    // 960 -> 800 on 20 December: at 960w one card photo is 79,145 B, at 800w
    // 58,180 B, and a card renders 356px wide on a phone.
    expect(imageUrl).toContain("card: [320, 640, 800]");
    expect(imageUrl).toContain("gallery: [320, 640, 960, 1280]");
    const img = read("client/src/components/OptimizedImage.tsx");
    expect(img).toContain("widthHint >= 1200 ? imageSrcSetWidths.gallery : imageSrcSetWidths.card");
  });
});
