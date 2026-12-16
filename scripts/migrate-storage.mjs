#!/usr/bin/env node
/**
 * Copy the media bucket from the old Supabase project into the database project.
 *
 * Why: files live in a second Supabase project nobody can administer. The app
 * reaches them through one module (server/storage.ts) with SUPABASE_URL and
 * SUPABASE_SERVICE_ROLE_KEY, so moving the objects and repointing those two
 * variables is the whole migration. Object keys are copied verbatim, which is
 * why no database row and no /storage/<key> URL changes.
 *
 * Usage:
 *   node scripts/migrate-storage.mjs --dry-run     plan only, writes nothing
 *   node scripts/migrate-storage.mjs               copy (idempotent, resumable)
 *   node scripts/migrate-storage.mjs --compare 10  hash-compare a sample
 *
 * Environment (never commit these, never print them):
 *   OLD_URL                    source project URL
 *   OLD_SERVICE_ROLE_KEY       source service-role key
 *   NEW_SERVICE_ROLE_KEY       target service-role key
 *   NEW_URL                    optional, defaults to the database project
 */
import { createClient } from "@supabase/supabase-js";
import { createHash } from "node:crypto";

const BUCKET = "altusplace";
const DEFAULT_NEW_URL = "https://nquqlqlkycpeutxyehly.supabase.co";

const args = process.argv.slice(2);
const DRY_RUN = args.includes("--dry-run");
const COMPARE = args.includes("--compare");
const compareAt = args.indexOf("--compare");
const COMPARE_SAMPLE = compareAt >= 0 ? Number(args[compareAt + 1] ?? 10) : 10;

const OLD_URL = process.env.OLD_URL;
const OLD_KEY = process.env.OLD_SERVICE_ROLE_KEY;
const NEW_URL = process.env.NEW_URL ?? DEFAULT_NEW_URL;
const NEW_KEY = process.env.NEW_SERVICE_ROLE_KEY;

function requireEnv(name, value) {
  if (!value) {
    console.error(`Missing ${name}. Set it in the environment; never in a file.`);
    process.exit(2);
  }
}

requireEnv("OLD_URL", OLD_URL);
requireEnv("OLD_SERVICE_ROLE_KEY", OLD_KEY);
requireEnv("NEW_SERVICE_ROLE_KEY", NEW_KEY);

const source = createClient(OLD_URL, OLD_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const target = createClient(NEW_URL, NEW_KEY, { auth: { persistSession: false, autoRefreshToken: false } });

const EXTENSION_TYPES = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  avif: "image/avif",
  heic: "image/heic",
  svg: "image/svg+xml",
  pdf: "application/pdf",
  mp4: "video/mp4",
  mov: "video/quicktime",
  txt: "text/plain",
  json: "application/json",
};

function contentTypeFor(key, metadata) {
  const fromMetadata = metadata?.mimetype;
  if (fromMetadata) return fromMetadata;
  const extension = key.split(".").pop()?.toLowerCase() ?? "";
  return EXTENSION_TYPES[extension] ?? "application/octet-stream";
}

/** Every object key in the bucket, walking "folders" and paginating each prefix. */
async function listAllKeys(client, label) {
  const keys = [];
  const queue = [""];

  while (queue.length > 0) {
    const prefix = queue.shift();
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await client.storage.from(BUCKET).list(prefix, { limit: 1000, offset });
      if (error) {
        throw new Error(`${label}: listing "${prefix}" failed (${error.statusCode ?? ""}): ${error.message}`);
      }
      if (!data || data.length === 0) break;

      for (const entry of data) {
        const path = prefix ? `${prefix}/${entry.name}` : entry.name;
        // A "folder" has no id and no metadata; a file has both.
        if (entry.id === null || entry.id === undefined) queue.push(path);
        else keys.push({ key: path, size: entry.metadata?.size ?? null });
      }
      if (data.length < 1000) break;
    }
  }

  return keys;
}

async function ensureBucket() {
  const { error } = await target.storage.getBucket(BUCKET);
  if (!error) return;
  const { error: createError } = await target.storage.createBucket(BUCKET, { public: false });
  if (createError) {
    throw new Error(`target bucket setup failed (${createError.statusCode ?? ""}): ${createError.message}`);
  }
  console.log(`created private bucket "${BUCKET}" on the target project`);
}

async function targetIndex() {
  const entries = await listAllKeys(target, "target");
  return new Map(entries.map((entry) => [entry.key, entry.size]));
}

async function download(client, key) {
  const { data, error } = await client.storage.from(BUCKET).download(key);
  if (error || !data) {
    throw new Error(`download ${key} failed: ${error?.message ?? "empty body"}`);
  }
  return Buffer.from(await data.arrayBuffer());
}

function sha256(buffer) {
  return createHash("sha256").update(buffer).digest("hex");
}

function formatBytes(bytes) {
  if (!bytes) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const exponent = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** exponent).toFixed(1)} ${units[exponent]}`;
}

async function copyAll() {
  const sourceEntries = await listAllKeys(source, "source");
  const totalBytes = sourceEntries.reduce((sum, entry) => sum + (entry.size ?? 0), 0);

  if (DRY_RUN) {
    console.log(`dry run: ${sourceEntries.length} objects, ${formatBytes(totalBytes)}`);
    for (const entry of sourceEntries.slice(0, 20)) {
      console.log(`  would copy ${entry.key} (${formatBytes(entry.size ?? 0)})`);
    }
    if (sourceEntries.length > 20) console.log(`  ... and ${sourceEntries.length - 20} more`);
    return;
  }

  await ensureBucket();
  const existing = await targetIndex();

  let copied = 0;
  let skipped = 0;
  let failed = 0;
  let copiedBytes = 0;
  const failures = [];

  for (const entry of sourceEntries) {
    try {
      const alreadyThere = existing.get(entry.key);
      if (alreadyThere !== undefined && entry.size !== null && alreadyThere === entry.size) {
        skipped += 1;
        console.log(`skipped ${entry.key} (already present, same size)`);
        continue;
      }

      const bytes = await download(source, entry.key);
      const { error } = await target.storage.from(BUCKET).upload(entry.key, bytes, {
        contentType: contentTypeFor(entry.key, { mimetype: null }),
        upsert: false,
      });
      if (error) throw new Error(error.message);

      copied += 1;
      copiedBytes += bytes.length;
      console.log(`copied  ${entry.key} (${formatBytes(bytes.length)})`);
    } catch (error) {
      failed += 1;
      failures.push(`${entry.key}: ${error instanceof Error ? error.message : String(error)}`);
      console.error(`failed  ${entry.key}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  const after = await targetIndex();
  const sourceKeys = new Set(sourceEntries.map((entry) => entry.key));
  const targetKeys = new Set(after.keys());
  const missingOnTarget = [...sourceKeys].filter((key) => !targetKeys.has(key));
  const extraOnTarget = [...targetKeys].filter((key) => !sourceKeys.has(key));

  console.log("");
  console.log("summary");
  console.log(`  source objects : ${sourceEntries.length}`);
  console.log(`  source bytes   : ${formatBytes(totalBytes)}`);
  console.log(`  copied         : ${copied} (${formatBytes(copiedBytes)})`);
  console.log(`  skipped        : ${skipped}`);
  console.log(`  failed         : ${failed}`);
  console.log(`  target objects : ${after.size}`);
  console.log(`  missing on target: ${missingOnTarget.length}`);
  for (const key of missingOnTarget) console.log(`    - ${key}`);
  console.log(`  extra on target  : ${extraOnTarget.length}`);
  for (const key of extraOnTarget) console.log(`    + ${key}`);

  if (failures.length > 0) {
    console.log("");
    console.log("failures");
    for (const failure of failures) console.log(`  ${failure}`);
  }

  const clean = failed === 0 && missingOnTarget.length === 0;
  console.log("");
  console.log(clean ? "KEY DIFF EMPTY: every source key exists on the target." : "KEY DIFF NOT EMPTY: do not switch.");
  process.exit(clean ? 0 : 1);
}

/** Deterministic sample: spread across prefixes, plus every 1345 checkout object. */
function pickSample(keys, size) {
  const byPrefix = new Map();
  for (const { key } of keys) {
    const prefix = key.split("/").slice(0, 3).join("/");
    if (!byPrefix.has(prefix)) byPrefix.set(prefix, key);
  }
  const sample = new Set([...byPrefix.values()].slice(0, size));
  for (const { key } of keys) {
    if (/^users\/1345\/checkout\//.test(key)) sample.add(key);
  }
  return [...sample];
}

async function compare() {
  const sourceEntries = await listAllKeys(source, "source");
  const sample = pickSample(sourceEntries, COMPARE_SAMPLE);
  let pass = 0;
  const failures = [];

  for (const key of sample) {
    try {
      const [oldBytes, newBytes] = await Promise.all([download(source, key), download(target, key)]);
      const same = sha256(oldBytes) === sha256(newBytes);
      if (same) {
        pass += 1;
        console.log(`match   ${key} (${formatBytes(oldBytes.length)})`);
      } else {
        failures.push(key);
        console.error(`MISMATCH ${key}: source ${oldBytes.length} bytes, target ${newBytes.length} bytes`);
      }
    } catch (error) {
      failures.push(key);
      console.error(`ERROR   ${key}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  const checkoutKeys = sample.filter((key) => /^users\/1345\/checkout\//.test(key));
  console.log("");
  console.log(`compared ${sample.length} objects: ${pass} match, ${failures.length} failed`);
  console.log(`of those, ${checkoutKeys.length} are the 1345 checkout documents`);
  process.exit(failures.length === 0 ? 0 : 1);
}

if (COMPARE) await compare();
else await copyAll();
