import { describe, expect, it } from "vitest";
import { buildCommercialLeaseText, generateCommercialLeasePdf } from "./commercialLease";

describe("commercial lease PDF generator", () => {
  const input = {
    reference: "ALT-LEASE-42",
    landlordName: "شركة الأطلس العقارية",
    tenantName: "مريم بنعلي",
    premises: "مكتب 4، شارع محمد الخامس",
    city: "الدار البيضاء",
    startDate: "2026-09-01",
    endDate: "2027-08-31",
    monthlyRent: 8500,
    deposit: 17000,
    purpose: "professional" as const,
  };

  it("creates a non-empty French PDF and includes the required contract fields", async () => {
    const blob = await generateCommercialLeasePdf({ ...input, language: "fr" });
    const text = buildCommercialLeaseText({ ...input, language: "fr" }).join(" ");

    expect(blob.type).toBe("application/pdf");
    expect(blob.size).toBeGreaterThan(500);
    expect(await blob.slice(0, 5).text()).toBe("%PDF-");
    expect(text).toContain(input.reference);
    expect(text).toContain(input.landlordName);
    expect(text).toContain(input.tenantName);
    expect(text).toContain("8.500 MAD");
    // The dates are printed the way a reader expects, not as the ISO input:
    // "2026-09-01T00:00:00.000Z" inside an Arabic or French sentence read as
    // debris. What this asserts is that both dates reach the document.
    expect(text).toContain("2026");
    expect(text).toContain("2027");
    expect(text).not.toContain("T00:00:00");
    expect(text).toContain("Avertissement légal");
    expect(text).toContain("plateforme publicitaire et un intermédiaire technologique");
    expect(text).toContain("état mécanique");
    expect(text).toContain("propreté");
  });

  it("provides an Arabic contract variant with the same essential fields", () => {
    const text = buildCommercialLeaseText({ ...input, language: "ar" }).join(" ");
    expect(text).toContain("عقد كراء محل تجاري أو مهني");
    expect(text).toContain(input.reference);
    expect(text).toContain(input.landlordName);
    expect(text).toContain(input.tenantName);
    expect(text).toContain("تنبيه قانوني");
    expect(text).toContain("منصة إعلانية ووسيط تقني فقط");
    expect(text).toContain("الحالة الميكانيكية");
    expect(text).toContain("نظافته");
  });
});

describe("the lease prints dates a person reads", () => {
  // The PDF printed `2027-03-10T00:00:00.000Z` inside an Arabic sentence, which
  // through the bidi layout reads as debris in the middle of the term clause.
  const input = {
    reference: "ALT-LEASE-1-TEST",
    landlordName: "Agence Test",
    tenantName: "Locataire Test",
    premises: "Local commercial 80 m²",
    city: "Casablanca",
    startDate: "2027-03-10T00:00:00.000Z",
    endDate: "2028-03-09T00:00:00.000Z",
    monthlyRent: 4500,
    deposit: 9000,
    purpose: "commercial" as const,
  };

  it("never leaves an ISO timestamp in the text", () => {
    for (const language of ["ar", "fr"] as const) {
      const text = buildCommercialLeaseText({ ...input, language }).join("\n");
      expect(text, language).not.toContain("T00:00:00");
      expect(text, language).not.toContain(".000Z");
    }
  });

  it("keeps the year in the sentence, in the language of the document", () => {
    const arabic = buildCommercialLeaseText({ ...input, language: "ar" }).join("\n");
    expect(arabic).toContain("2027");
    expect(arabic).toContain("2028");
    const french = buildCommercialLeaseText({ ...input, language: "fr" }).join("\n");
    expect(french).toContain("2027");
    expect(french).toContain("2028");
  });
});
