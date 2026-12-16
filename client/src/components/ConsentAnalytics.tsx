import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { hasLegalConsent } from "@/lib/legalDisclosure";
import { LEGAL_CONSENT_EVENT } from "@/config/brand";

import { resolveGa4MeasurementId } from "@/lib/ga4";

// Never trust the raw variable: a malformed id would load a tag that never
// reports, which is worse than no tag because it looks like analytics works.
const GA4_ID = resolveGa4MeasurementId(import.meta.env.VITE_GA4_MEASUREMENT_ID).id;
const META_PIXEL_ID = import.meta.env.VITE_META_PIXEL_ID as string | undefined;
const CONSENT_EVENT = LEGAL_CONSENT_EVENT;

type MetaPixelFunction = ((...args: unknown[]) => void) & {
  queue: unknown[][];
  loaded?: boolean;
  version?: string;
};

function loadScript(src: string, id: string) {
  if (document.getElementById(id)) return;
  const script = document.createElement("script");
  script.id = id;
  script.async = true;
  script.src = src;
  document.head.appendChild(script);
}

function enableAnalytics() {
  if (GA4_ID) {
    loadScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA4_ID)}`, "ALTUSplace-ga4-script");
    window.dataLayer = window.dataLayer ?? [];
    const gtag = window.gtag ?? ((...args: unknown[]) => { window.dataLayer?.push(args); });
    window.gtag = gtag;
    gtag("js", new Date());
    // send_page_view stays off here: the effect below sends one page_view per
    // route, including the first. Letting config send its own would count the
    // landing page twice and every later navigation zero times.
    gtag("config", GA4_ID, { anonymize_ip: true, transport_type: "beacon", send_page_view: false });
  }

  if (META_PIXEL_ID) {
    const fbq = window.fbq ?? (Object.assign((...args: unknown[]) => { fbqImpl.queue.push(args); }, { queue: [] as unknown[][] }) as MetaPixelFunction);
    const fbqImpl = fbq;
    fbqImpl.loaded = true;
    fbqImpl.version = "2.0";
    window.fbq = fbqImpl;
    fbqImpl("init", META_PIXEL_ID);
    fbqImpl("track", "PageView");
    loadScript("https://connect.facebook.net/en_US/fbevents.js", "ALTUSplace-meta-pixel-script");
  }
}

export default function ConsentAnalytics() {
  const [location] = useLocation();
  // Bumped when consent arrives, so the page_view effect runs for the page the
  // visitor is already on rather than waiting for their next click.
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const start = () => {
      if (!hasLegalConsent()) return;
      enableAnalytics();
      setReady(true);
    };
    start();
    window.addEventListener(CONSENT_EVENT, start);
    return () => window.removeEventListener(CONSENT_EVENT, start);
  }, []);

  // The SPA never reloads, so without this every route change after the first
  // is invisible to GA4 and the whole session is credited to the landing page.
  useEffect(() => {
    if (!ready) return;
    const gtag = window.gtag;
    if (typeof gtag !== "function") return;
    gtag("event", "page_view", {
      page_location: window.location.href,
      page_path: location,
      page_title: document.title,
    });
  }, [location, ready]);

  return null;
}

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    fbq?: MetaPixelFunction;
  }
}
