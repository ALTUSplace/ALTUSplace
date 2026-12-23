import { trpc } from "@/lib/trpc";

/**
 * Whether the site is browsable only (server READ_ONLY_MODE).
 *
 * Browse-only means nothing is collected. The server refuses every write, but a
 * form that only fails when submitted is worse than a form that is not there:
 * the visitor fills it, then loses it. The entry points ask this hook and stay
 * out of the page while the flag is on.
 *
 * Cached for the life of the page and never refetched on focus: the answer only
 * changes with a deploy, and a form appearing mid-session would be a surprise.
 */
export function useReadOnlyMode(): boolean {
  // Outside a tRPC provider (unit renders of a page) there is no flag to read:
  // treat that as off, which is also the server's default.
  try {
    const { data } = trpc.auth.readOnlyStatus.useQuery(undefined, {
      staleTime: Infinity,
      refetchOnWindowFocus: false,
      retry: false,
    });
    return data?.readOnly === true;
  } catch {
    return false;
  }
}
