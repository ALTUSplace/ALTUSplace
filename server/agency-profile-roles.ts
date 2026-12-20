// Which accounts have a public agency profile.
//
// `/agency/<id>` used to return a page for any user id, so a renter's name, city
// and address were readable on a public route keyed by a guessable number. Only
// an agency has a business face to show: the two roles that own listings and
// pass through the partner flow.
//
// Deliberately NOT "has a published listing": whether an agency with no approved
// listing should have a public page at all is the owner's call, and this list
// only decides who is an agency, not who is entitled to a page.
export const PUBLIC_AGENCY_ROLES = ["owner", "partner"] as const;

export type PublicAgencyRole = (typeof PUBLIC_AGENCY_ROLES)[number];

export function hasPublicAgencyProfile(role: string | null | undefined): boolean {
  return (PUBLIC_AGENCY_ROLES as readonly string[]).includes(role ?? "");
}
