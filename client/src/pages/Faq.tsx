import LegalDocPage from "./LegalDocPage";
import source from "../../../legal/faq.md?raw";

export default function Faq() {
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
      path="/faq"
    />
  );
}
