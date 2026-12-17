import LegalDocPage from "./LegalDocPage";
import source from "../../../legal/conditions-utilisation.md?raw";

export default function ConditionsUtilisation() {
  return (
    <LegalDocPage
      source={source}
      titles={{
        ar: "شروط الاستخدام",
        fr: "Conditions d'utilisation",
        en: "Terms of service",
      }}
      descriptions={{
        ar: "شروط وقواعد استخدام منصة ALTUSplace لكراء السيارات والعقارات في المغرب: الحجز، الدفع، الإلغاء، الضمان المالي والتعويضات.",
        fr: "Conditions et règles d'utilisation de la plateforme ALTUSplace pour la location de voitures et de biens au Maroc : réservation, paiement, annulation, caution et indemnisation.",
        en: "Terms and rules for using the ALTUSplace platform for car and property rentals in Morocco: booking, payment, cancellation, deposit and compensation.",
      }}
      headings={{
        ar: "شروط الاستخدام",
        fr: "Conditions d'utilisation",
        en: "Terms of service",
      }}
      path="/conditions-utilisation"
    />
  );
}
