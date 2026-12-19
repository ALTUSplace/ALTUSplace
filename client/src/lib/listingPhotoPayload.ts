/**
 * What an upload sends to the listing mutation.
 *
 * The uploader has always stored every file it is given: it loops the selection,
 * uploads each one and hands back the whole list. Three pages then kept
 * `images[0]` and dropped the rest, so a listing built from a three-photo
 * selection carried one photo - and the publish gate then refused it with
 * "il en faut 3 au minimum", which reads to an agency as a broken upload.
 *
 * This is the one place that turns the uploader's list into a mutation payload:
 * the first photo is the cover, and every photo is in `images`, so a three-file
 * selection is three stored photos or an error, never a silent partial save.
 */
export type UploadedPhoto = { url: string; verificationProof: string };

export type ListingPhotoPayload = {
  imageUrl: string;
  imageVerificationProof: string;
  images: UploadedPhoto[];
};

/** The payload for a set of uploaded photos, or null when none is usable. */
export function listingPhotoPayload(uploaded: readonly UploadedPhoto[]): ListingPhotoPayload | null {
  const photos = uploaded.filter((photo) => Boolean(photo?.url) && Boolean(photo?.verificationProof));
  const cover = photos[0];
  if (!cover) return null;
  return {
    imageUrl: cover.url,
    imageVerificationProof: cover.verificationProof,
    images: photos,
  };
}
