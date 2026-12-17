/**
 * What we can say about a photo WITHOUT sending it anywhere.
 *
 * Everything in this file runs on our own CPU over the bytes we already hold:
 * dimensions, container format, whether the file carries camera EXIF, and a
 * 64-bit difference hash that lets us recognise the same photo arriving twice.
 * That is the whole local budget. "Is this a stock photo, a 3D render, an AI
 * image, another agency's watermarked shot, or a real photo of a Peugeot 208"
 * is not answerable here — it needs a vision model, which is why that lives
 * behind an explicit switch in `externalVision.ts` and why the default outcome
 * of a photo check is `hold`, never `publish`.
 *
 * Being explicit about that boundary is the point: a local check that pretends
 * to judge authenticity would be worse than no check, because it would publish.
 */
import sharp from "sharp";
import type { Sharp } from "sharp";
import type { VerificationCheck } from "../../shared/listingVerification";

export type PhotoForensics = {
  width: number;
  height: number;
  format: string;
  byteSize: number;
  /** True when the container carries EXIF and the EXIF names a camera maker. */
  hasCameraExif: boolean;
  cameraHints: string[];
  /** 16 hex chars (64 bits) from a 9x8 greyscale difference hash. */
  dHash: string;
};

/** Below this, a card renders blurry at the 2x sizes the grid uses. */
export const MIN_PHOTO_WIDTH = 800;
export const MIN_PHOTO_HEIGHT = 600;

/**
 * Two photos within this Hamming distance are the same picture re-encoded:
 * WhatsApp and Instagram re-compress hard but keep the layout, and 6 bits of
 * 64 survives that while still separating two different cars in the same
 * colour on the same tarmac.
 */
export const DUPLICATE_DISTANCE = 6;

const CAMERA_HINTS = [
  "apple",
  "iphone",
  "samsung",
  "sm-",
  "xiaomi",
  "redmi",
  "huawei",
  "honor",
  "oppo",
  "vivo",
  "oneplus",
  "realme",
  "canon",
  "nikon",
  "sony",
  "fujifilm",
  "panasonic",
  "gopro",
  "dji",
  "tecno",
  "infinix",
];

/**
 * Screen-shaped PNGs. A phone screenshot of a manufacturer's website is a
 * common way a "photo" arrives, and it is exactly the prank shape Kamal is
 * worried about, so it is worth a hold when the container is PNG, the pixels
 * are a known device resolution, and there is no camera EXIF.
 */
const SCREEN_SIZES: ReadonlyArray<[number, number]> = [
  [1080, 1920],
  [1080, 2340],
  [1080, 2400],
  [1170, 2532],
  [1179, 2556],
  [1242, 2688],
  [1284, 2778],
  [1290, 2796],
  [750, 1334],
  [828, 1792],
  [1125, 2436],
  [1440, 2560],
  [1536, 2048],
  [2048, 1536],
  [1920, 1080],
];

export async function analyzePhoto(bytes: Buffer): Promise<PhotoForensics> {
  const image = sharp(bytes, { failOn: "none" });
  const metadata = await image.metadata();
  const width = metadata.width ?? 0;
  const height = metadata.height ?? 0;

  const exif = metadata.exif ?? null;
  const exifText = exif ? exif.toString("latin1").toLowerCase() : "";
  const cameraHints = exifText
    ? CAMERA_HINTS.filter((hint) => exifText.includes(hint))
    : [];

  const dHash = await differenceHash(image);

  return {
    width,
    height,
    format: metadata.format ?? "unknown",
    byteSize: bytes.byteLength,
    hasCameraExif: cameraHints.length > 0,
    cameraHints,
    dHash,
  };
}

/**
 * 9x8 greyscale, then one bit per horizontal neighbour comparison: cheap,
 * stable under re-encoding and resizing, and good enough to catch the same
 * photo submitted twice, which is the case that matters.
 */
async function differenceHash(image: Sharp): Promise<string> {
  const { data } = await image
    .clone()
    .greyscale()
    .resize(9, 8, { fit: "fill" })
    .raw()
    .toBuffer({ resolveWithObject: true });
  let bits = "";
  for (let row = 0; row < 8; row += 1) {
    for (let column = 0; column < 8; column += 1) {
      const left = data[row * 9 + column];
      const right = data[row * 9 + column + 1];
      bits += left > right ? "1" : "0";
    }
  }
  let hex = "";
  for (let index = 0; index < bits.length; index += 4) {
    hex += parseInt(bits.slice(index, index + 4), 2).toString(16);
  }
  return hex;
}

export function hammingDistance(a: string, b: string): number {
  if (a.length !== b.length) return Number.MAX_SAFE_INTEGER;
  let distance = 0;
  for (let index = 0; index < a.length; index += 1) {
    let xor = parseInt(a[index], 16) ^ parseInt(b[index], 16);
    while (xor > 0) {
      distance += xor & 1;
      xor >>= 1;
    }
  }
  return distance;
}

export function isSamePhoto(a: string, b: string): boolean {
  return hammingDistance(a, b) <= DUPLICATE_DISTANCE;
}

function isScreenShaped(forensics: PhotoForensics): boolean {
  return SCREEN_SIZES.some(([width, height]) => width === forensics.width && height === forensics.height);
}

/**
 * The local verdict on one photo. Returns a `hold` check (not a pass) when the
 * photo is too small or looks like a screenshot, and nothing at all when it is
 * simply a photo we cannot judge — the caller adds the vision result or the
 * `photo_not_verified` hold.
 */
export function localPhotoChecks(
  forensics: PhotoForensics,
  options: { index: number; duplicateOf?: { listingId: number } | null },
): VerificationCheck[] {
  const checks: VerificationCheck[] = [];
  const label = `photo ${options.index + 1}`;

  if (options.duplicateOf) {
    checks.push({
      id: "photos_authentic",
      verdict: "fail",
      code: "photo_duplicate",
      detail: `${label} is the same image as listing ${options.duplicateOf.listingId}`,
    });
    return checks;
  }

  if (forensics.width < MIN_PHOTO_WIDTH || forensics.height < MIN_PHOTO_HEIGHT) {
    checks.push({
      id: "photos_authentic",
      verdict: "hold",
      code: "photo_too_small",
      detail: `${label} is ${forensics.width}x${forensics.height}`,
    });
    return checks;
  }

  if (forensics.format === "png" && !forensics.hasCameraExif && isScreenShaped(forensics)) {
    checks.push({
      id: "photos_authentic",
      verdict: "hold",
      code: "photo_screenshot",
      detail: `${label} is a ${forensics.width}x${forensics.height} png with no camera exif`,
    });
  }

  return checks;
}
