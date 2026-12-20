// Supabase Storage-backed file helpers.
//
// Uploads go to the private `altusplace` bucket using the service-role key
// (SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY). Downloads return /storage/{key}
// paths served by the /storage proxy route (storageProxy.ts), which enforces
// per-key authorization and 307-redirects to a short-lived signed URL.

import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { ENV } from "./_core/env";

export const STORAGE_BUCKET = "altusplace";

// Signed read URLs only need to outlive the proxy redirect; the proxy re-signs
// on every request, so a stale URL can never outlive its own use.
const SIGNED_URL_TTL_SECONDS = 3600;

// Image keys may be cached by the browser for an hour (see storageProxy), so
// their signed URL has to outlive that hour comfortably: a cached redirect
// pointing at an expired URL is a broken image for the rest of the cache life.
const IMAGE_SIGNED_URL_TTL_SECONDS = 86_400;

let client: SupabaseClient | null = null;

function getSupabase(): SupabaseClient {
  const projectUrl = ENV.supabaseUrl;
  const serviceRoleKey = ENV.supabaseServiceRoleKey;
  if (!projectUrl || !serviceRoleKey) {
    throw new Error(
      "Storage config missing: set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY",
    );
  }
  client ??= createClient(projectUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client;
}

function normalizeKey(relKey: string): string {
  return relKey.replace(/^\/+/, "");
}

function appendHashSuffix(relKey: string): string {
  const hash = crypto.randomUUID().replace(/-/g, "").slice(0, 8);
  const lastDot = relKey.lastIndexOf(".");
  if (lastDot === -1) return `${relKey}_${hash}`;
  return `${relKey.slice(0, lastDot)}_${hash}${relKey.slice(lastDot)}`;
}

// Idempotent per-process: ensure the bucket exists so the first upload in a
// fresh deployment never fails on a missing bucket.
let bucketReady: Promise<void> | null = null;
function ensureBucket(): Promise<void> {
  bucketReady ??= (async () => {
    const storage = getSupabase().storage;
    const { error: getError } = await storage.getBucket(STORAGE_BUCKET);
    if (!getError) return;
    const { error: createError } = await storage.createBucket(STORAGE_BUCKET, {
      public: false,
    });
    if (createError) {
      throw new Error(
        `Supabase Storage bucket setup failed (${createError.statusCode ?? ""}): ${createError.message}`,
      );
    }
  })();
  return bucketReady;
}

export async function storagePut(
  relKey: string,
  data: Buffer | Uint8Array | string,
  contentType = "application/octet-stream",
  options: { keySuffix?: string } = {},
): Promise<{ key: string; url: string }> {
  const key = options.keySuffix
    ? `${normalizeKey(relKey)}${options.keySuffix}`
    : appendHashSuffix(normalizeKey(relKey));
  await ensureBucket();
  const { error } = await getSupabase().storage.from(STORAGE_BUCKET).upload(key, data, {
    contentType,
    upsert: false,
  });
  if (error) {
    throw new Error(
      `Supabase Storage upload failed (${error.statusCode ?? ""}): ${error.message}`,
    );
  }
  return { key, url: `/storage/${key}` };
}

export async function storageGet(relKey: string): Promise<{ key: string; url: string }> {
  const key = normalizeKey(relKey);
  return { key, url: `/storage/${key}` };
}

export async function storageGetSignedUrl(
  relKey: string,
  ttlSeconds = SIGNED_URL_TTL_SECONDS,
): Promise<string> {
  const key = normalizeKey(relKey);
  await ensureBucket();
  const { data, error } = await getSupabase()
    .storage.from(STORAGE_BUCKET)
    .createSignedUrl(key, ttlSeconds);
  if (error) {
    throw new Error(
      `Supabase Storage signed URL failed (${error.statusCode ?? ""}): ${error.message}`,
    );
  }
  if (!data?.signedUrl) throw new Error("Supabase returned an empty signed URL");
  return data.signedUrl;
}

/**
 * Whether an object exists in the bucket.
 *
 * The proxy asks this before serving a variant, so a photo uploaded before the
 * variants existed falls back to the original instead of a 404. Callers cache
 * the answer; a variant never disappears once written.
 */
export async function storageObjectExists(relKey: string): Promise<boolean> {
  const key = normalizeKey(relKey);
  const slash = key.lastIndexOf("/");
  const prefix = slash === -1 ? "" : key.slice(0, slash);
  const name = slash === -1 ? key : key.slice(slash + 1);
  await ensureBucket();
  const { data, error } = await getSupabase()
    .storage.from(STORAGE_BUCKET)
    .list(prefix, { search: name, limit: 100 });
  if (error) return false;
  return (data ?? []).some(entry => entry.name === name);
}

export { IMAGE_SIGNED_URL_TTL_SECONDS };

/**
 * Read an object's bytes. Used to build a width variant on first request for a
 * photo that was uploaded before the variants existed.
 */
export async function getStorageObjectBytes(relKey: string): Promise<Buffer | null> {
  const key = normalizeKey(relKey);
  await ensureBucket();
  const { data, error } = await getSupabase().storage.from(STORAGE_BUCKET).download(key);
  if (error || !data) return null;
  return Buffer.from(await data.arrayBuffer());
}
