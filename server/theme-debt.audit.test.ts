import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * Theme-debt guard.
 *
 * index.css carries a palette kill-switch that remaps stock Tailwind colours onto
 * the brand ramps: bg-amber-500 resolves to #0A192F (deep navy) and text-slate-950
 * to near-black, which is how the profile page ended up with 1.19:1 text in light
 * mode. Every colour on a page must come through a theme token so both modes stay
 * readable. This test fails if a stock palette utility or a raw hex colour comes
 * back into any file the theme-debt batch converted.
 *
 * Fix by using the tokens: bg-bg-surface / bg-bg-muted / bg-bg-elevated,
 * text-ink-primary / text-ink-secondary / text-ink-tertiary,
 * bg-accent-clay(-soft) / bg-accent-warm(-soft) / bg-accent-amber(-soft) /
 * bg-accent-green(-soft) / bg-accent-red(-soft), border-border-subtle|default|strong.
 */
const FILES = [
  "client/src/pages/AgencyDashboard.tsx",
  "client/src/pages/Success.tsx",
  "client/src/components/PaymentCheckoutModal.tsx",
  "client/src/pages/PartnerDashboard.tsx",
  "client/src/pages/Help.tsx",
  "client/src/components/admin/EscrowLedgerTable.tsx",
  "client/src/components/TwoFactorAuthModal.tsx",
  "client/src/components/SecurePaymentModal.tsx",
  "client/src/components/DigitalContractModal.tsx",
  "client/src/pages/Favorites.tsx",
  "client/src/pages/DisputeResolution.tsx",
  "client/src/pages/AddCar.tsx",
  "client/src/components/CMIPaymentModal.tsx",
  "client/src/components/AdvancedMediaUpload.tsx",
  "client/src/pages/RouteLanding.tsx",
  "client/src/pages/PropertiesForRent.tsx",
  "client/src/pages/BookingMessages.tsx",
  "client/src/pages/BlogArticleRentalTerms.tsx",
  "client/src/pages/BlogArticleForeignLicence.tsx",
  "client/src/pages/BlogArticleBookingSteps.tsx",
  "client/src/pages/BlogArticleAgencyPrep.tsx",
  "client/src/components/DisasterRecoveryTab.tsx",
  "client/src/pages/SuperAdminDashboard.tsx",
  "client/src/pages/SuperDashboard.tsx",
  "client/src/components/admin/CommissionController.tsx",
  "client/src/components/WhatsAppNotificationModal.tsx",
  "client/src/components/admin/skeletons.tsx",
  "client/src/components/admin/MetricCards.tsx",
  "client/src/pages/About.tsx",
  "client/src/components/LoadingAnimation.tsx",
  "client/src/pages/SupportTickets.tsx",
  "client/src/components/admin/RevenueChart.tsx",
  "client/src/components/FavoriteButton.tsx",
];

const STOCK_PALETTE =
  /\b(?:bg|text|border|ring|divide|from|via|to|shadow|fill|stroke|outline|decoration)-(?:slate|zinc|neutral|stone|gray|amber|emerald|red|blue|green|yellow|indigo|purple|pink|teal|cyan|orange|lime|sky|violet|fuchsia|rose)-\d{2,3}\b/;
const RAW_HEX = /#[0-9A-Fa-f]{6}\b/;

// Payment-network marks (Visa / Mastercard) are brand colours, not theme colours.
const ALLOWED_HEX = new Set(["#1A1F71", "#EB001B", "#F79E1B"]);

describe("theme-debt guard", () => {
  it.each(FILES)("%s uses theme tokens, not stock palette classes or raw hex", (file) => {
    const source = readFileSync(resolve(process.cwd(), file), "utf8");
    const offenders: string[] = [];

    source.split("\n").forEach((line, index) => {
      if (STOCK_PALETTE.test(line)) {
        offenders.push(`${file}:${index + 1} stock palette class: ${line.trim().slice(0, 120)}`);
      }
      for (const match of line.matchAll(new RegExp(RAW_HEX, "g"))) {
        if (!ALLOWED_HEX.has(match[0].toUpperCase())) {
          offenders.push(`${file}:${index + 1} raw hex colour ${match[0]}: ${line.trim().slice(0, 120)}`);
        }
      }
    });

    expect(offenders).toEqual([]);
  });
});
