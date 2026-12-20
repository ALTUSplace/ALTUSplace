import { useEffect } from "react";
import LegalDocPage from "./LegalDocPage";
import source from "../../../legal/faq.md?raw";
import { useLanguage } from "@/contexts/LanguageContext";
import { renderJsonLd, SITE_URL } from "@/lib/seo";

export const FAQ_PATH = "/faq";

type Qa = { q: string; a: string };

/**
 * Reads one language's question/answer pairs straight out of `legal/faq.md`.
 *
 * The markdown is the page's only source of truth, so the structured data is
 * derived from it rather than kept in a parallel list that would drift the
 * first time someone edits a question. The file is laid out as
 * `<!-- lang:xx -->` blocks, each with `# Title` and `## Question` sections.
 */
export function faqPairs(markdown: string, lang: string): Qa[] {
  const blocks = markdown.split(/<!--\s*lang:(\w+)\s*-->/);
  let body = "";
  for (let i = 1; i < blocks.length; i += 2) {
    if (blocks[i] === lang) body = blocks[i + 1] ?? "";
  }
  if (!body) return [];

  const pairs: Qa[] = [];
  const sections = body.split(/^##\s+/m).slice(1);
  for (const section of sections) {
    const [heading, ...rest] = section.split("\n");
    const question = heading.trim();
    const answer = rest.join(" ").replace(/\s+/g, " ").trim();
    if (question && answer) pairs.push({ q: question, a: answer });
  }
  return pairs;
}

export default function Faq() {
  const { language } = useLanguage();

  useEffect(() => {
    const pairs = faqPairs(source, language);
    if (pairs.length === 0) return;
    renderJsonLd("faq-jsonld", {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      inLanguage:
        language === "ar" ? "ar-MA" : language === "fr" ? "fr" : "en",
      url: `${SITE_URL}${FAQ_PATH}`,
      mainEntity: pairs.map(pair => ({
        "@type": "Question",
        name: pair.q,
        acceptedAnswer: { "@type": "Answer", text: pair.a },
      })),
    });
  }, [language]);

  return (
    <LegalDocPage
      source={source}
      titles={{
        ar: "الأسئلة الشائعة",
        fr: "Questions fréquentes",
        en: "Frequently asked questions",
      }}
      descriptions={{
        ar: "أجوبة عن شروط الكراء، تأكيد الحجز، الوكالات الشريكة والتواصل مع الدعم فـ ALTUSplace.",
        fr: "Réponses sur les conditions de location, la confirmation d'une réservation, les agences partenaires et le contact du support ALTUSplace.",
        en: "Answers on rental conditions, booking confirmation, partner agencies and how to reach ALTUSplace support.",
      }}
      headings={{
        ar: "الأسئلة الشائعة",
        fr: "Questions fréquentes",
        en: "Frequently asked questions",
      }}
      path={FAQ_PATH}
    />
  );
}
