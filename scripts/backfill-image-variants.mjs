#!/usr/bin/env node
/**
 * Writes the width variants of every listing photo already in the bucket.
 *
 * New uploads get their variants from `storeImageVariants` in the upload
 * procedure; this is the one-off pass for the photos that were uploaded before
 * it existed. It only ADDS objects: `<key>.w400.webp`, `.w800.webp` and
 * `.w1600.webp` next to each original. It never reads back into a row, never
 * rewrites or deletes an original, and deleting every derived key returns the
 * bucket to exactly what it holds now.
 *
 *   node scripts/backfill-image-variants.mjs            # dry run: what would be written
 *   node scripts/backfill-image-variants.mjs --write    # write the variants
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";

const ROOT = resolve(import.meta.dirname, "..");
const BUCKET = "altusplace";
const WIDTHS = [400, 800, 1600];
const WRITE = process.argv.includes("--write");

function env(name) {
  const fromProcess = process.env[name];
  if (fromProcess) return fromProcess;
  try {
    const text = readFileSync(resolve(ROOT, ".env"), "utf8");
    const line = text.split("\n").find((l) => l.startsWith(`${name}=`));
    return line ? line.slice(name.length + 1).trim().replace(/^["']|["']$/g, "") : "";
  } catch {
    return "";
  }
}

const url = env("SUPABASE_URL");
const key = env("SUPABASE_SERVICE_ROLE_KEY");
if (!url || !key) {
  console.error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  process.exit(1);
}
const storage = createClient(url, key, { auth: { persistSession: false } }).storage.from(BUCKET);

async function listAll(prefix = "") {
  const out = [];
  let offset = 0;
  for (;;) {
    const { data, error } = await storage.list(prefix, { limit: 100, offset });
    if (error) throw new Error(`list ${prefix}: ${error.message}`);
    if (!data || data.length === 0) break;
    for (const entry of data) {
      const path = prefix ? `${prefix}/${entry.name}` : entry.name;
      // A folder entry has no metadata; recurse into it.
      if (!entry.id && !entry.metadata) out.push(...(await listAll(path)));
      else out.push(path);
    }
    if (data.length < 100) break;
    offset += data.length;
  }
  return out;
}

const VARIANT = /\.w(400|800|1600)\.webp$/;
const PHOTO = /\.(jpe?g|png|webp)$/i;

const objects = await listAll();
const variants = objects.filter((k) => VARIANT.test(k));
const photos = objects.filter(
  (k) => PHOTO.test(k) && !VARIANT.test(k) && /\/listings\//.test(k),
);

const have = new Set(variants);
const plan = [];
for (const photo of photos) {
  const { data, error } = await storage.download(photo);
  if (error || !data) {
    console.warn(`skip ${photo}: ${error?.message ?? "no bytes"}`);
    continue;
  }
  const bytes = Buffer.from(await data.arrayBuffer());
  const meta = await sharp(bytes).metadata();
  const width = meta.width ?? 0;
  const wanted = WIDTHS.filter((w) => w < width && !have.has(`${photo}.w${w}.webp`));
  if (wanted.length) plan.push({ photo, width, bytes: bytes.length, wanted });
}

console.log(`bucket objects: ${objects.length} (photos ${photos.length}, variants already ${variants.length})`);
console.log(`photos needing variants: ${plan.length}`);
let total = 0;
for (const item of plan) {
  const sizes = [];
  for (const w of item.wanted) {
    if (!WRITE) {
      const out = await sharp(item.bytes).rotate().resize({ width: w, withoutEnlargement: true }).webp({ quality: 72 }).toBuffer();
      sizes.push(`${w}:${out.length}B`);
      total += out.length;
      continue;
    }
    const out = await sharp(item.bytes).rotate().resize({ width: w, withoutEnlargement: true }).webp({ quality: 72 }).toBuffer();
    const { error } = await storage.upload(`${item.photo}.w${w}.webp`, out, { contentType: "image/webp", upsert: false });
    if (error) console.warn(`  failed ${item.photo}.w${w}.webp: ${error.message}`);
    else {
      sizes.push(`${w}:${out.length}B`);
      total += out.length;
    }
  }
  console.log(`  ${item.photo} (${item.width}px, ${item.bytes}B) -> ${sizes.join(" ")}`);
}
console.log(`${WRITE ? "wrote" : "would write"} ${plan.reduce((n, i) => n + i.wanted.length, 0)} variants, ${total} bytes total`);
