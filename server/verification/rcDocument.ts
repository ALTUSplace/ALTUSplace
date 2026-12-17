/**
 * The registre de commerce check, as far as it can honestly go without a human.
 *
 * Kamal's first rule is that the RC must be attached and must match the agency.
 * His second, from the same evening, is that the RC never leaves our server. So
 * the machine checks what is checkable here — is a document attached, is it
 * plausibly a document, has THIS document been approved — and the comparison of
 * the printed name and number against the account is his, done once per agency,
 * with the document on his screen.
 *
 * That is why there is no text extraction here and no reader port: an earlier
 * version of this file compared an OCR'd name and number, and the only OCR we
 * have is off-server. Rather than leave that path lying around with a switch on
 * it, it is gone. A future change that wants it back has to add it deliberately.
 */
import { createHash } from "node:crypto";

export type RcDocumentRef = {
  /** Private storage key, e.g. users/2/agency-documents/rc-1700000000.pdf */
  key: string;
  mimeType: string;
  byteSize: number;
  /** sha256 of the bytes as uploaded. Approval is bound to this, not to the key. */
  sha256: string;
};

export const RC_MIN_BYTES = 20 * 1024;
export const RC_MAX_BYTES = 15 * 1024 * 1024;
const RC_MIME_TYPES = new Set(["application/pdf", "image/jpeg", "image/png", "image/webp"]);

/**
 * Is this even a document? A 4 KB PNG of a white rectangle is not, and catching
 * it here is worth it: it is the difference between "a human looks at a scan"
 * and "a human opens a blank image and has to guess".
 */
export function rcDocumentShapeProblem(document: RcDocumentRef | null): string | null {
  if (!document) return "no document attached";
  if (!RC_MIME_TYPES.has(document.mimeType)) return `unsupported type ${document.mimeType}`;
  if (document.byteSize < RC_MIN_BYTES) return `too small (${document.byteSize} bytes)`;
  if (document.byteSize > RC_MAX_BYTES) return `too large (${document.byteSize} bytes)`;
  if (!document.key.startsWith("users/")) return "key outside the user's own prefix";
  if (!/^[0-9a-f]{64}$/.test(document.sha256)) return "missing content hash";
  return null;
}

export function sha256Hex(bytes: Buffer): string {
  return createHash("sha256").update(bytes).digest("hex");
}

export type RcApprovalState =
  /** No document on the account. */
  | { state: "missing" }
  /** A document exists but nobody has approved it. */
  | { state: "pending" }
  /** Approved, but the file on the account is not the file that was approved. */
  | { state: "replaced" }
  /** Approved and unchanged. */
  | { state: "approved" };

/**
 * Approval is bound to the bytes, not to the account.
 *
 * If an agency replaces its RC after Kamal approved it, the approval stops
 * applying — otherwise an agency could get one honest document approved and then
 * swap in any image and keep publishing automatically. The hash comparison is
 * what makes that impossible.
 */
export function rcApprovalState(input: {
  document: RcDocumentRef | null;
  approvedAt: Date | null;
  approvedSha256: string | null;
}): RcApprovalState {
  if (!input.document) return { state: "missing" };
  if (!input.approvedAt || !input.approvedSha256) return { state: "pending" };
  if (input.approvedSha256 !== input.document.sha256) return { state: "replaced" };
  return { state: "approved" };
}
