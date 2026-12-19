/**
 * The city copy slug for a URL segment.
 *
 * The city catalogue, the copy file and the URL do not always spell a city the
 * same way: the copy for Tangier is stored under `tanger`, the URL is
 * `/city/tangier`, and the sitemap lists `tangier`. Two consumers resolved that
 * by hand and disagreed — the build script used a `copySlug` field on its own
 * list, the runtime prerenderer used the raw URL segment — so `/city/tangier`
 * served the copy to a browser and the fallback title, with no body, to a
 * crawler, while `/city/tanger` served a complete page nobody linked to.
 *
 * One function, used by both, so a second spelling cannot come back.
 *
 * It returns the key the copy is stored under, not whether copy exists: this
 * module must stay free of imports so the build scripts can load it with Node,
 * and the copy lives in a JSON file the client bundles. Callers look the key up
 * and fall back when it is absent, which is the same answer as `undefined`.
 */
const CITY_COPY_ALIASES: Record<string, string> = {
  // طنجة: the copy file spells it `tanger`, the site spells the page `tangier`.
  tangier: "tanger",
};

export function cityCopySlugFor(segment: string | null | undefined): string | undefined {
  const slug = (segment ?? "").trim().toLowerCase();
  if (!slug) return undefined;
  return CITY_COPY_ALIASES[slug] ?? slug;
}
