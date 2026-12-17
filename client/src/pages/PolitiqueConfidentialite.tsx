import LegalDocPage from "./LegalDocPage";
import source from "../../../legal/politique-confidentialite.md?raw";

export default function PolitiqueConfidentialite() {
  return (
    <LegalDocPage
      source={source}
      titles={{
        ar: "سياسة الخصوصية",
        fr: "Politique de confidentialité",
        en: "Privacy policy",
      }}
      descriptions={{
        ar: "كيفية جمع ومعالجة بياناتك الشخصية في ALTUSplace وحماية معلوماتك عند كراء السيارات والعقارات بالمغرب، وفق القانون رقم 09-08.",
        fr: "Comment ALTUSplace collecte et traite vos données personnelles et protège vos informations lors de la location de voitures et de biens au Maroc, conformément à la loi 09-08.",
        en: "How ALTUSplace collects and processes your personal data and protects your information when renting cars and properties in Morocco, under Law 09-08.",
      }}
      headings={{
        ar: "سياسة الخصوصية",
        fr: "Politique de confidentialité",
        en: "Privacy policy",
      }}
      path="/politique-confidentialite"
    />
  );
}
