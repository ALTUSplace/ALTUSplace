/**
 * The Organization node, in one place.
 *
 * The site links to none of its own social profiles, and the Organization JSON-LD
 * carried no `sameAs`, no alternate names and no contact address, so a search
 * engine had nothing tying the brand to the accounts that post under it. Both the
 * footer and the structured data read these constants, so a profile URL is
 * written once.
 *
 * `rel="me"` on the footer anchors is the other half: it is the link-side signal
 * that these accounts are the same entity as this site.
 */
export const ORGANIZATION_SOCIAL_PROFILES = [
  { network: "TikTok", url: "https://www.tiktok.com/@altusplace.ma" },
  { network: "Instagram", url: "https://www.instagram.com/altus_place/" },
  { network: "YouTube", url: "https://www.youtube.com/@altusplace" },
  { network: "X", url: "https://x.com/ALTUSplace" },
  { network: "Facebook", url: "https://www.facebook.com/profile.php?id=61597465165349" },
] as const;

/** Names the brand is written with: Latin spacing, and the two Arabic spellings. */
export const ORGANIZATION_ALTERNATE_NAMES = ["ALTUS PLACE", "ألتوس بلايس", "آلتوس بلايس"] as const;

export const ORGANIZATION_CONTACT_EMAIL = "contact.altusplace@gmail.com";

/** The Organization node's fields, so the head, the prerenderer and tests agree. */
export function organizationJsonLdFields() {
  return {
    alternateName: [...ORGANIZATION_ALTERNATE_NAMES],
    sameAs: ORGANIZATION_SOCIAL_PROFILES.map((profile) => profile.url),
    contactPoint: {
      "@type": "ContactPoint" as const,
      contactType: "customer support",
      email: ORGANIZATION_CONTACT_EMAIL,
      availableLanguage: ["ar", "fr", "en"],
    },
  };
}
