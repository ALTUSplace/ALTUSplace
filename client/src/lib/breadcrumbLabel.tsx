import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

/**
 * The last crumb of the site-wide breadcrumb should name the page, not its
 * route family: the car's name on a car page, the city on a city page, the
 * article's title on an article. The breadcrumb lives in the app shell and
 * knows only the URL, so a page registers its own name here.
 *
 * Only the page should call `useBreadcrumbLabel` — one writer per page — and it
 * clears on unmount so the next route never inherits a stale name.
 */
type BreadcrumbLabelState = { label: string | null; setLabel: (label: string | null) => void };

const BreadcrumbLabelContext = createContext<BreadcrumbLabelState>({ label: null, setLabel: () => {} });

export function BreadcrumbLabelProvider({ children }: { children: ReactNode }) {
  const [label, setLabel] = useState<string | null>(null);
  const value = useMemo(() => ({ label, setLabel }), [label]);
  return <BreadcrumbLabelContext.Provider value={value}>{children}</BreadcrumbLabelContext.Provider>;
}

export function useBreadcrumbLabel(label: string | null | undefined) {
  const { setLabel } = useContext(BreadcrumbLabelContext);
  const clean = (label ?? "").trim() || null;
  useEffect(() => {
    setLabel(clean);
    return () => setLabel(null);
  }, [clean, setLabel]);
}

export function useBreadcrumbLabelValue(): string | null {
  return useContext(BreadcrumbLabelContext).label;
}
