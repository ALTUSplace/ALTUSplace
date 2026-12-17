import LegalDocPage from "./LegalDocPage";
import source from "../../../legal/mentions-legales.md?raw";

export default function MentionsLegales() {
  return (
    <LegalDocPage
      source={source}
      titles={{
        ar: "الإعلان القانوني",
        fr: "Mentions légales",
        en: "Legal notice",
      }}
      descriptions={{
        ar: "المعلومات القانونية لمنصة ALTUSplace: الناشر، النشاط، الاستضافة، الملكية الفكرية والقانون المغربي المطبق.",
        fr: "Informations légales d'ALTUSplace : éditeur, activité, hébergement, propriété intellectuelle et droit marocain applicable.",
        en: "Legal information for ALTUSplace: publisher, activity, hosting, intellectual property and applicable Moroccan law.",
      }}
      headings={{
        ar: "الإعلان القانوني",
        fr: "Mentions légales",
        en: "Legal notice",
      }}
      path="/mentions-legales"
    />
  );
}
