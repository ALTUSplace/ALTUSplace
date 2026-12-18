/**
 * WhatsApp deep-link helpers shared by the voucher, success and car detail
 * pages. wa.me expects an international digits-only number (no "+", no
 * separators) and an URL-encoded prefilled message.
 */

/**
 * Normalizes a phone number to the digits-only form wa.me expects.
 * Returns an empty string when the value is missing or too short to be a
 * real number (guards against placeholder content).
 */
export function normalizeWhatsAppNumber(phone: string | null | undefined): string {
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 8 ? digits : '';
}

/**
 * Builds a `https://wa.me/<number>?text=<message>` deep link. Returns an
 * empty string when the phone number is unusable so callers can hide the
 * WhatsApp action instead of opening a broken link.
 */
export function buildWhatsAppUrl(phone: string | null | undefined, message: string): string {
  const number = normalizeWhatsAppNumber(phone);
  if (!number) return '';
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

/**
 * There is deliberately no platform concierge number any more. It used to be
 * read from VITE_WHATSAPP_SUPPORT_PHONE, which inlined a real phone number into
 * the public JS bundle on every build. Nothing reads that variable now, so no
 * number can reach the client again; contact happens through the site itself
 * and through the agency's own published number.
 */
/**
 * The number a listing may put behind a contact button, or '' when there is none.
 *
 * Demo inventory has no agency behind it: its rows carry a placeholder number
 * (+212522000000 on the seeded catalogue), and opening a chat with it tells a
 * customer the site is broken. A demo listing therefore has no contact number,
 * and the button is replaced by a line saying so.
 */
export function contactableWhatsAppNumber(listing: {
  isDemo?: boolean | null;
  whatsappNumber?: string | null;
  whatsappPhone?: string | null;
  agencyPhone?: string | null;
} | null | undefined): string {
  if (!listing || listing.isDemo === true) return '';
  return listing.whatsappNumber || listing.whatsappPhone || listing.agencyPhone || "";
}

export const SUPPORT_WHATSAPP_NUMBER = "";

/** Kept for existing callers: with no concierge line there is no support link. */
export function buildSupportWhatsAppUrl(message: string): string {
  void message;
  return "";
}

/**
 * Contact deep link for a listing: the agency's own WhatsApp number when it
 * publishes one. Returns '' when it does not, so callers hide the action
 * instead of dialling somebody else's number.
 */
export function buildContactWhatsAppUrl(
  preferredPhone: string | null | undefined,
  message: string,
): string {
  return buildWhatsAppUrl(preferredPhone, message);
}

/**
 * Agency click-to-chat (wa.me) helpers shared with the server.
 *
 * `normalizeWaNumber` is the strict Moroccan mobile validator used by the
 * agency profile/onboarding forms and the agency settings router;
 * `buildWaMeUrl` builds the deep link and `buildAgencyWhatsAppMessage` the
 * pre-filled Arabic message used on listing detail pages and the booking
 * success screen. See shared/whatsapp.ts for the implementation.
 */
export {
  buildAgencyWhatsAppMessage,
  buildWaMeUrl,
  normalizeWaNumber,
  whatsappNumberSchema,
} from "@shared/whatsapp";
