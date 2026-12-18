import { trpc } from "@/lib/trpc";
import { trpcApiUrl, trpcFetch } from "./lib/trpcLink";
import { UNAUTHED_ERR_MSG } from '@shared/const';
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { httpBatchLink, TRPCClientError } from "@trpc/client";
import { createRoot } from "react-dom/client";
import { MotionConfig } from "framer-motion";
import superjson from "superjson";
import App from "./App";
import { startLogin } from "./const";
import "./index.css";

/**
 * A 401 is not a retryable failure: the answer will not change, and the default
 * 1s/2s/4s backoff turned a signed-out visitor into eight seconds of nothing
 * before a page showed its error state. Everything else keeps the default.
 */
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (failureCount, error) => {
        if (error instanceof TRPCClientError && error.message === UNAUTHED_ERR_MSG) return false;
        return failureCount < 3;
      },
    },
  },
});

let redirectingToLogin = false;

const redirectToLoginIfUnauthorized = (error: unknown) => {
  try {
    if (!(error instanceof TRPCClientError)) return;
    if (typeof window === "undefined") return;

    const isUnauthorized = error.message === UNAUTHED_ERR_MSG;
    if (!isUnauthorized) return;

    // Only attempt navigation once, so a stream of UNAUTHORIZED errors (protected
    // queries firing without a session) can't turn into a redirect loop.
    if (redirectingToLogin) return;
    redirectingToLogin = true;
    startLogin();
  } catch (redirectError) {
    // startLogin() must never crash react-query's cache/mutation update loop: a
    // throwing navigator left queries stuck in isPending (infinite spinners).
    console.error("[Auth] Failed to start login redirect:", redirectError);
  }
};

/**
 * A failed query used to log only its message. "Unable to transform response
 * from server" then named nothing: it took a replay of every request on the page
 * to find out which call had failed. The procedure path and the query hash are
 * both on the error already, so the console names the query from now on.
 */
const describeQueryError = (error: unknown, queryHash: string): string => {
  const path = error instanceof TRPCClientError ? (error.data as { path?: string } | null | undefined)?.path : undefined;
  return path ? `path=${path} query=${queryHash}` : `query=${queryHash}`;
};

queryClient.getQueryCache().subscribe(event => {
  if (event.type === "updated" && event.action.type === "error") {
    const error = event.query.state.error;
    // Passive page-load failures must NEVER hijack anonymous visitors on public
    // pages to the login gate — even if a protected query leaks onto a public
    // route. Only user-initiated mutations redirect (see the mutation cache below).
    console.error("[API Query Error]", describeQueryError(error, event.query.queryHash), error);
  }
});

queryClient.getMutationCache().subscribe(event => {
  if (event.type === "updated" && event.action.type === "error") {
    const error = event.mutation.state.error;
    redirectToLoginIfUnauthorized(error);
    console.error("[API Mutation Error]", error);
  }
});

const trpcClient = trpc.createClient({
  links: [
    httpBatchLink({
      url: trpcApiUrl,
      transformer: superjson,
      fetch: trpcFetch,
    }),
  ],
});

createRoot(document.getElementById("root")!).render(
  <trpc.Provider client={trpcClient} queryClient={queryClient}>
    <QueryClientProvider client={queryClient}>
      {/* `user` disables transform/layout motion for visitors who ask for
          reduced motion, while keeping subtle opacity fades. */}
      <MotionConfig reducedMotion="user">
        <App />
      </MotionConfig>
    </QueryClientProvider>
  </trpc.Provider>
);
