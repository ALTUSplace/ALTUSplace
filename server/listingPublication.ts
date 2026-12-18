import { TRPCError } from "@trpc/server";
import { PUBLIC_LISTING_STATUSES, type ListingStatus } from "./constants/listingStatuses";

/**
 * A listing with no photograph is never published.
 *
 * This is the server's rule, not the UI's: a rental card is a photo first, and a
 * card with no picture prints an empty frame to a customer. The owner decided on
 * 2026-12-18 that the transition itself must fail, on every path that can make a
 * listing public, with a refusal the agency can act on — not a silent no-op.
 *
 * Every path that writes a public status must call `assertPublishable` first.
 */
export function isPublicStatus(status: string | null | undefined): boolean {
  return PUBLIC_LISTING_STATUSES.includes(status as ListingStatus);
}

/** The listing's usable photos: the gallery first, then the legacy single URL. */
export function listingPhotos(listing: {
  images?: readonly (string | null | undefined)[] | null;
  imageUrl?: string | null;
}): string[] {
  const gallery = (listing.images ?? [])
    .map((entry) => (typeof entry === "string" ? entry.trim() : ""))
    .filter((entry) => entry.length > 0);
  if (gallery.length > 0) return gallery;
  const single = (listing.imageUrl ?? "").trim();
  return single ? [single] : [];
}

/**
 * A photo this platform can vouch for: one stored through the upload path, with
 * its hash and its originality proof. Anything else — an external URL, a stock
 * photo, a file dropped into the platform's own /assets folder — never went
 * through the screen, so it is not a verified photo and cannot carry a
 * publication.
 */
export function isPlatformPhoto(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/storage/")) return true;
  try {
    const parsed = new URL(trimmed, "https://altusplace.vercel.app");
    return parsed.hostname.endsWith(".supabase.co") && parsed.pathname.startsWith("/storage/v1/object/");
  } catch {
    return false;
  }
}

/** Photos that are not ours, named so the refusal can quote them back. */
export function foreignPhotos(listing: {
  images?: readonly (string | null | undefined)[] | null;
  imageUrl?: string | null;
}): string[] {
  return listingPhotos(listing).filter((url) => !isPlatformPhoto(url));
}

/**
 * How many photos a listing needs before it may be published. The owner settled
 * this on 2026-12-18: three for a car, four for a property. A rental card is a
 * photo first, and one picture is not enough to judge a vehicle or a flat.
 */
export const REQUIRED_PHOTOS: Record<"car" | "real_estate", number> = {
  car: 3,
  real_estate: 4,
};

export function requiredPhotoCount(category: string | null | undefined): number {
  return category === "real_estate" ? REQUIRED_PHOTOS.real_estate : REQUIRED_PHOTOS.car;
}

/** The refusal, in the words the agency reads. Arabic first, French after. */
export function publishRefusalMessage(category?: string | null, found?: number): string {
  const needed = requiredPhotoCount(category);
  const isProperty = category === "real_estate";
  const nounAr = isProperty ? "العقار" : "السيارة";
  const nounFr = isProperty ? "du bien" : "du véhicule";
  return [
    `ما يمكنش ننشرو إعلان بـ${found ?? 0} تصاور. خاصنا ${needed} تصاور على الأقل ل${nounAr}.`,
    `زيد ${Math.max(0, needed - (found ?? 0))} تصويرة ومن بعد عاود أرسل الطلب — الإعلان كيبقى غير منشور حتى يكمل العدد.`,
    "",
    `Une annonce avec ${found ?? 0} photo(s) ne peut pas être publiée : il en faut ${needed} au minimum pour ${nounFr}.`,
    `Ajoutez les photos manquantes puis renvoyez la demande — l'annonce reste non publiée tant que le compte n'y est pas.`,
  ].join("\n");
}

/** Refusal when the automated screen is off and nobody has looked yet. */
export function needsHumanReviewMessage(): string {
  return [
    "الفحص الآلي ديال التصاور ماشي خدام دابا، فهاد الإعلان كيبقى فقائمة المراجعة حتى يشوفو واحد من الفريق.",
    "ما كاين حتى خطأ عندك — غير تسنى المراجعة، وغادي تنشر تلقائياً من بعد ما تتأكد التصاور.",
    "",
    "Le contrôle automatique des photos n'est pas actif : cette annonce reste en file de relecture humaine.",
    "Ce n'est pas une erreur de votre part — la publication suivra après vérification par l'équipe.",
  ].join("\n");
}

/** Refusal when a photo did not come through the platform's upload path. */
export function foreignPhotoRefusalMessage(count: number): string {
  return [
    `فهاد الإعلان ${count} تصويرة ماشي مرفوعة من المنصة (رابط خارجي ولا ملف ديال الموقع).`,
    "كل تصويرة خاصها تتطلع من صفحة الإعلان باش تدوز على الفحص وتاخد بصمتها. حيّد الروابط الخارجية وعاود ارفع التصاور.",
    "",
    `${count} photo(s) de cette annonce ne viennent pas du téléversement de la plateforme (lien externe ou fichier du site).`,
    "Chaque photo doit être téléversée depuis la page de l'annonce pour passer le contrôle et recevoir son empreinte. Retirez les liens externes et téléversez à nouveau.",
  ].join("\n");
}

/**
 * Throws unless the listing has at least one photo. Call it before every write
 * that sets a public status.
 */
export function assertPublishable(listing: {
  id?: number;
  title?: string | null;
  category?: string | null;
  images?: readonly (string | null | undefined)[] | null;
  imageUrl?: string | null;
}, options: { byHuman?: boolean; screenConfigured?: boolean } = {}): void {
  const found = listingPhotos(listing).length;
  const needed = requiredPhotoCount(listing.category);
  const foreign = foreignPhotos(listing);
  if (foreign.length > 0) {
    throw new TRPCError({
      code: "PRECONDITION_FAILED",
      message: foreignPhotoRefusalMessage(foreign.length),
      cause: { reason: "listing_photos_not_uploaded", listingId: listing.id ?? null, count: foreign.length },
    });
  }
  if (found < needed) {
    throw new TRPCError({
      code: "PRECONDITION_FAILED",
      message: publishRefusalMessage(listing.category, found),
      cause: {
        reason: "listing_photos_below_minimum",
        listingId: listing.id ?? null,
        title: listing.title ?? null,
        found,
        needed,
      },
    });
  }
  // The automated photo screen is off (no vision key). Nothing may publish these
  // photos automatically: a person has to look at them first. A human approval is
  // that look, so it is the only path allowed through in this state.
  const screenConfigured = options.screenConfigured ?? true;
  if (!screenConfigured && !options.byHuman) {
    throw new TRPCError({
      code: "PRECONDITION_FAILED",
      message: needsHumanReviewMessage(),
      cause: { reason: "needs_human_review", listingId: listing.id ?? null, title: listing.title ?? null },
    });
  }
  return;
}

