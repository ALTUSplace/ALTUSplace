/**
 * The customer's express acceptance of the terms at the moment of booking.
 *
 * Why this exists: the bookings table already carried
 * `cancellation_policy_accepted_at`, but the server wrote it from its own clock
 * on every insert, so it recorded the platform's timestamp rather than anything
 * the customer did. The withdrawal right in article 5 of the terms (seven days,
 * law 31-08) can only be waived by an agreement the customer actually gives, so
 * the acceptance has to travel with the booking request and be refused when it
 * is absent or names a different version of the terms.
 *
 * The label is the customer-facing sentence. Arabic and French are legal's
 * wording; the English one mirrors it and still needs legal's review.
 */

export const BOOKING_TERMS_VERSION = "terms-2026-12-17";

export const BOOKING_TERMS_PATH = "/conditions-utilisation";

export type BookingTermsLanguage = "ar" | "fr" | "en";

export const BOOKING_TERMS_CONSENT_LABEL: Record<BookingTermsLanguage, string> = {
  ar: "أوافق على شروط الاستخدام. وأفهم أن لي حق الرجوع خلال سبعة أيام وفق القانون 31-08، وأنني إذا طلبت أن يبدأ الكراء قبل انتهاء هذا الأجل فإنني أعبر عن موافقتي الصريحة عند الحجز.",
  fr: "J'accepte les conditions d'utilisation. Je comprends que je dispose d'un droit de rétractation de sept jours au titre de la loi 31-08 et que, si je demande que la location commence plus tôt, je donne mon accord exprès au moment de la réservation.",
  en: "I accept the Terms of Use. I understand that I have a seven-day right of withdrawal under Law 31-08, and that where I ask for the rental to start earlier, I give my express agreement at the time of booking.",
};

/** The acceptance the client sends with a booking request. */
export type BookingTermsConsent = {
  version: string;
  language: BookingTermsLanguage;
};

/**
 * True only for an acceptance that names the version of the terms currently
 * published. A booking request carrying an older or invented version is
 * refused rather than silently upgraded.
 */
export function isCurrentTermsConsent(consent: BookingTermsConsent | null | undefined): boolean {
  return Boolean(consent && consent.version === BOOKING_TERMS_VERSION);
}
