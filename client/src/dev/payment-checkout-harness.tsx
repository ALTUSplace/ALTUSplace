/**
 * Dev-only render harness for PaymentCheckoutModal.
 *
 * The modal mounts only inside SecurePaymentModal during the payment step, so
 * there is no URL that renders it on its own and no way to look at it in either
 * theme without walking a booking through checkout. This page renders it with a
 * fixture booking instead.
 *
 * It is NOT part of the app: nothing imports it, the production build's only
 * input is client/index.html, and client/harness/ is outside publicDir, so this
 * file and its page are absent from dist/public. Reach it with the Vite dev
 * server: /harness/payment-checkout.html?theme=light|dark.
 */
import { createRoot } from "react-dom/client";
import PaymentCheckoutModal from "@/components/PaymentCheckoutModal";
import "@/index.css";

const params = new URLSearchParams(window.location.search);
const theme = params.get("theme") === "dark" ? "dark" : "light";
document.documentElement.classList.toggle("dark", theme === "dark");
document.documentElement.setAttribute("data-theme", theme);

const root = createRoot(document.getElementById("root")!);
root.render(
  <div className="min-h-screen bg-bg-page p-4">
    <PaymentCheckoutModal
      isOpen
      onClose={() => {}}
      onSuccess={() => {}}
      amount={1250}
      currency="MAD"
      description="Toyota Clio — 5 أيام، الدار البيضاء"
      bookingDetails={{ title: "Toyota Clio", startDate: "2026-12-28", endDate: "2027-01-02", days: 5 }}
    />
  </div>,
);
