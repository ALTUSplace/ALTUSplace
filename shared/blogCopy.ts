/**
 * The blog copy: the index and the three articles, in Arabic, French and
 * English, plus the two lookups the pages and the prerenderers use.
 *
 * This file is data, not a module with side effects: no imports, no
 * `import.meta`, no `process.env`. Two very different consumers read it — the
 * client pages through Vite, and the server prerenderer inside the Node bundle
 * that answers `/api/*`. On 2026-12-19 an import of `client/src/lib/seo` from
 * the server renderer crashed every API invocation at boot, so the copy is kept
 * where nothing can throw while it loads.
 *
 * `scripts/prerender.mjs` cannot import TypeScript, so it transforms this file
 * with esbuild at build time and imports the result; the words are the same
 * either way, which is the point.
 */

export type BlogLanguage = "ar" | "fr" | "en";

export type BlogBlock = {
  /** `sections` and `blocks` name the heading `heading` or `title`. */
  heading?: string;
  title?: string;
  body: string;
  /** The question the section tells the reader to ask. */
  ask?: string;
  /** A link to a sibling article, rendered under the section it belongs to. */
  related?: { label: string; href: string };
  items?: readonly string[];
};

export type BlogPostCopy = {
  title: string;
  description: string;
  kicker: string;
  heading: string;
  intro: string;
  sections?: readonly BlogBlock[];
  steps?: readonly BlogBlock[];
  blocks?: readonly BlogBlock[];
  checklistTitle?: string;
  checklist?: readonly string[];
  notesTitle?: string;
  notes?: readonly string[];
  askLabel?: string;
  /** A caution the page prints under the body, e.g. "information, not legal advice". */
  disclaimer?: string;
  sourcesTitle?: string;
  sources?: readonly { label: string; href: string }[];
  termsLabel?: string;
  ctaTitle: string;
  ctaBody: string;
  ctaLabel: string;
  backLabel: string;
  publishedLabel: string;
};

export type BlogIndexCopy = {
  title: string;
  description: string;
  h1: string;
  intro: string;
  // `href` is the article the card links to, so the prerendered index can hand
  // a crawler the same link the page shows.
  cards: readonly { kicker: string; title: string; body: string; href: string }[];
  note: string;
};

export type BlogPost = { slug: string; path: string; publishedAt: string };

/** Every published article, in the order the index lists them. */
export const BLOG_POSTS: readonly BlogPost[] = [
  { slug: "conditions-location-voiture-maroc", path: "/blog/conditions-location-voiture-maroc", publishedAt: "2026-12-13" },
  { slug: "reserver-voiture-en-ligne-maroc", path: "/blog/reserver-voiture-en-ligne-maroc", publishedAt: "2026-12-15" },
  { slug: "preparer-agence-location-altusplace", path: "/blog/preparer-agence-location-altusplace", publishedAt: "2026-12-16" },
  { slug: "permis-etranger-location-voiture-maroc", path: "/blog/permis-etranger-location-voiture-maroc", publishedAt: "2026-12-17" },
  { slug: "location-longue-duree-maroc", path: "/blog/location-longue-duree-maroc", publishedAt: "2026-12-22" },
  { slug: "location-voiture-sans-caution", path: "/blog/location-voiture-sans-caution", publishedAt: "2026-12-22" },
  { slug: "location-voiture-sans-carte-credit", path: "/blog/location-voiture-sans-carte-credit", publishedAt: "2026-12-24" },
];

const COPY = {
  "index": {
    "ar": {
      "title": "مدونة: أدلة كراء السيارات والعقارات في المغرب",
      "description": "أدلة وافية حول كراء السيارات في الدار البيضاء ومراكش وأكادير، نصائح القيادة الآمنة، وفرص الاستثمار العقاري في طنجة.",
      "h1": "دلائل كراء السيارات والاستثمار العقاري في المغرب",
      "intro": "هنا كنجمعو المقالات والأدلة: كراء السيارات، الاستثمار العقاري، ونصائح القيادة في المغرب.",
      "cards": [
        {
          "kicker": "دليل الكراء",
          "title": "شنو تقرا فشروط الكراء قبل ما تحجز سيارة",
          "body": "الضمان، الفرانشيز، الكيلومترات، الوقود، السن وسياسة الإلغاء: شنو كيعني كل بند فالعرض، وشنو خاصك تسول عليه قبل ما تخلص.",
          "href": "/blog/conditions-location-voiture-maroc"
        },
        {
          "kicker": "دليل الحجز",
          "title": "كيفاش كتحجز سيارة: الخطوات واحدة بواحدة",
          "body": "من اختيار المدينة والتواريخ، حتى التأكيد والوثائق اللي كتعرضها للوكالة فعين المكان والضمان: شنو كيتوقع منك فكل خطوة.",
          "href": "/blog/reserver-voiture-en-ligne-maroc"
        },
        {
          "kicker": "دليل الوكالات",
          "title": "شنو خاصك تحضر قبل ما تسجل وكالتك",
          "body": "المعلومات ديال الوكالة، وشنو خاصك لكل سيارة (الثمن، الضمان، الكيلومترات، الوقود، السن، الإلغاء)، وشنو كتلقى فلوحة الوكالة.",
          "href": "/blog/preparer-agence-location-altusplace"
        },
        {
          "kicker": "دليل السواقة",
          "title": "الرخصة الأجنبية وكراء السيارة فالمغرب",
          "body": "المادة 2 من مدونة السير: الرخصة الأجنبية السارية كتسمح بالسواقة حتى سنة، وشنو كتزيد الوكالة فوق القانون.",
          "href": "/blog/permis-etranger-location-voiture-maroc"
        },
        {
          "kicker": "دليل الكراء الطويل",
          "title": "الكراء الطويل ديال العقار: شنو كيقول القانون 67.12",
          "body": "العقد المكتوب وشنو خاصو يذكر، الكوسيون ما يفوقش شهرين وكيرجع فشهر، محضر الحالة، والإشعار بجوج شهور: ملخص القانون 67.12 قبل ما تسيني.",
          "href": "/blog/location-longue-duree-maroc"
        },
        {
          "kicker": "دليل الضمانة",
          "title": "كراء سيارة بلا ضمانة فالمغرب",
          "body": "شنو كيتم حبسه بالضبط، الفرق بين الضمانة والفرانشيز، امتى كتقدر الوكالة تنقصها ولا تسقطها، وشنو خاص يكون مكتوب قبل ما تسيني.",
          "href": "/blog/location-voiture-sans-caution"
        },
        {
          "kicker": "دليل الأداء",
          "title": "كراء سيارة بلا كارت ديال الكريدي",
          "body": "الفرق بين الأداء والضمانة، شنو معنى حبس المبلغ على الكارت، وشنو تسول عليه إلا كان عندك غير كارت ديال الديبي.",
          "href": "/blog/location-voiture-sans-carte-credit"
        }
      ],
      "note": "هنا كنجمعو الأدلة ديالنا. الصفحة كتكبر كل مرة كنزيدو دليل جديد، وما كاينش شي زر كيدق عليه وما كيوقع والو."
    },
    "fr": {
      "title": "Blog : guides voiture et immobilier au Maroc",
      "description": "Dossiers complets sur la location de voitures à Casablanca, Marrakech et Agadir, conseils de conduite et opportunités immobilières.",
      "h1": "Guides location de voitures et immobilier au Maroc",
      "intro": "Nous rassemblons ici nos articles et nos guides : location de voitures, investissement immobilier et conseils de conduite au Maroc.",
      "cards": [
        {
          "kicker": "Guide de location",
          "title": "Ce qu’il faut lire dans les conditions avant de réserver une voiture",
          "body": "Dépôt de garantie, franchise, kilométrage, carburant, âge minimum et politique d’annulation : ce que veut dire chaque ligne de l’offre, et ce qu’il faut demander avant de payer.",
          "href": "/blog/conditions-location-voiture-maroc"
        },
        {
          "kicker": "Guide de réservation",
          "title": "Réserver une voiture : les étapes, une par une",
          "body": "Du choix de la ville et des dates à la confirmation, aux documents présentés à l’agence en personne et au dépôt de garantie : ce qui est attendu de vous à chaque étape.",
          "href": "/blog/reserver-voiture-en-ligne-maroc"
        },
        {
          "kicker": "Guide des agences",
          "title": "Ce qu’il faut préparer avant d’inscrire votre agence",
          "body": "Les informations de l’agence, ce qu’il faut pour chaque voiture (prix, garantie, kilométrage, carburant, âge, annulation), et ce que vous trouverez dans l’espace agence.",
          "href": "/blog/preparer-agence-location-altusplace"
        },
        {
          "kicker": "Guide conduite",
          "title": "Permis étranger et location de voiture au Maroc",
          "body": "Article 2 du code de la route : un permis étranger en cours de validité permet de conduire un an au plus, et ce que l’agence ajoute.",
          "href": "/blog/permis-etranger-location-voiture-maroc"
        },
        {
          "kicker": "Guide location longue durée",
          "title": "Location longue durée : ce que dit la loi 67.12",
          "body": "Le contrat écrit et ses mentions, la caution plafonnée à deux mois et rendue sous un mois, l’état des lieux, le préavis de deux mois : l’essentiel avant de signer.",
          "href": "/blog/location-longue-duree-maroc"
        },
        {
          "kicker": "Guide de la caution",
          "title": "Location de voiture sans caution au Maroc",
          "body": "Ce qui est immobilisé exactement, la différence entre la caution et la franchise, quand une agence la réduit ou la lève, et ce qui doit être écrit avant de signer.",
          "href": "/blog/location-voiture-sans-caution"
        },
        {
          "kicker": "Guide du paiement",
          "title": "Location de voiture sans carte de crédit",
          "body": "La différence entre payer et laisser une caution, ce qu'est un blocage sur carte, et les questions à poser si vous n'avez qu'une carte de débit.",
          "href": "/blog/location-voiture-sans-carte-credit"
        }
      ],
      "note": "Nous rassemblons nos guides ici. La page grandit à chaque nouveau guide, et il n’y a aucun bouton qui ne fait rien."
    },
    "en": {
      "title": "Blog: car rental and property guides in Morocco",
      "description": "In-depth guides on car rental in Casablanca, Marrakech and Agadir, safe driving tips, and property investment opportunities.",
      "h1": "Car rental and property guides in Morocco",
      "intro": "We collect our articles and guides here: car rental, property investment, and driving advice in Morocco.",
      "cards": [
        {
          "kicker": "Rental guide",
          "title": "What to read in the rental terms before you book a car",
          "body": "Deposit, excess, mileage, fuel, minimum age and cancellation policy: what each line of the offer means, and what to ask before you pay.",
          "href": "/blog/conditions-location-voiture-maroc"
        },
        {
          "kicker": "Booking guide",
          "title": "Booking a car: the steps, one at a time",
          "body": "From choosing the city and the dates to the confirmation, the documents you show the agency in person, and the deposit: what is expected of you at each step.",
          "href": "/blog/reserver-voiture-en-ligne-maroc"
        },
        {
          "kicker": "Agency guide",
          "title": "What to prepare before you register your agency",
          "body": "The agency details, what you need for each car (price, deposit, mileage, fuel, age, cancellation), and what you will find in the agency dashboard.",
          "href": "/blog/preparer-agence-location-altusplace"
        },
        {
          "kicker": "Driving guide",
          "title": "Foreign licence and renting a car in Morocco",
          "body": "Article 2 of the road code: a valid foreign licence lets you drive for one year at most, and what the agency adds on top.",
          "href": "/blog/permis-etranger-location-voiture-maroc"
        },
        {
          "kicker": "Long-term rental guide",
          "title": "Long-term rental: what law 67.12 says",
          "body": "The written contract and what it must contain, the deposit capped at two months and returned within one, the inventory, the two-month notice: what to know before you sign.",
          "href": "/blog/location-longue-duree-maroc"
        },
        {
          "kicker": "Deposit guide",
          "title": "Renting a car in Morocco without a deposit",
          "body": "What is actually held, the difference between a deposit and an excess, when an agency lowers or waives it, and what has to be written before you sign.",
          "href": "/blog/location-voiture-sans-caution"
        },
        {
          "kicker": "Payment guide",
          "title": "Renting a car without a credit card",
          "body": "The difference between paying and leaving a deposit, what a card hold is, and what to ask if you only have a debit card.",
          "href": "/blog/location-voiture-sans-carte-credit"
        }
      ],
      "note": "We collect our guides here. The page grows with each new guide, and there is no button that does nothing."
    }
  },
  "conditions-location-voiture-maroc": {
    "ar": {
      "title": "شروط كراء السيارة فالمغرب: شنو تقرا قبل ما تحجز",
      "description": "الضمان، الفرانشيز، الكيلومترات، الوقود، السن وسياسة الإلغاء: شرح بسيط لكل بند فشروط كراء السيارة بالمغرب، وكيفاش تقراه فكل عرض فـ ALTUSplace قبل ما تحجز.",
      "kicker": "دليل الكراء",
      "heading": "شنو تقرا فشروط الكراء قبل ما تحجز سيارة",
      "intro": "الثمن فالنهار ماشي هو الثمن الحقيقي ديال الكراء. الضمان، الفرانشيز، الكيلومترات، الوقود، السن، وسياسة الإلغاء كيتبدلو من وكالة لوكالة، وهادشي هو اللي كيحدد شحال غادي تخلص فالأخير. فـ ALTUSplace كل صفحة سيارة كتبين الشروط ديال الوكالة قبل ما تحجز. هنا شنو كيعني كل بند، وشنو خاصك تسول عليه.",
      "sections": [
        {
          "heading": "الضمان (الكوسيون)",
          "body": "مبلغ مسترد كيتخلص عند الوكالة، وكيرجع ليك من بعد ما ترجع السيارة بلا ضرر. المبلغ مكتوب بالدرهم فصفحة السيارة، حتى قبل ما تدخل للحجز.",
          "ask": "واش الضمان كيتخلص كاش ولا بالكارت؟ وشحال كيبقى الوقت باش يرجع ليك من بعد الإرجاع؟",
          "related": {"label": "كراء سيارة بلا ضمانة: كيفاش كتخدم الضمانة", "href": "/blog/location-voiture-sans-caution"}
        },
        {
          "heading": "الفرانشيز (التحمل)",
          "body": "أقصى مبلغ كيبقى على عاتقك فحالة حادث، حتى إلا كان التأمين شامل. كيبان فصفحة السيارة وكيتكتب فالعقد قبل ما تسيني.",
          "ask": "واش التأمين كيغطي الزجاج والعجلات؟ وواش كاين تأمين زايد كينقص ليك الفرانشيز؟"
        },
        {
          "heading": "الكيلومترات",
          "body": "كاين عروض بكيلومترات محدودة (عدد كيلومترات فالنهار) وكاين اللي بلا حد. إلا كنت غادي تدور بزاف، هاد البند وحدو كيبدل الثمن.",
          "ask": "شحال كيتكلف الكيلومتر الزايد؟ وواش الحساب كيتراكم على مدة الكراء كاملة؟"
        },
        {
          "heading": "الوقود",
          "body": "القاعدة المعتادة: كتاخدها عامرة وترجعها عامرة. بعض الوكالات كتطلب نفس المستوى اللي لقيت فيه السيارة، وكاين اللي كيخلص النقص.",
          "ask": "واش مستوى الوقود مكتوب فالعقد؟ وواش كاين كارت وقود ديال الوكالة، وشمن محطات كتقبلها؟"
        },
        {
          "heading": "السن وسنوات الرخصة",
          "body": "كل عرض كيحدد السن الأدنى للسواق وعدد سنوات الرخصة المطلوبة، وكيبانو بجوج فصفحة السيارة.",
          "ask": "واش الرخصة الأجنبية مقبولة؟ وواش كاين مبلغ زايد على السواق اللي عندو أقل من 25 عام؟"
        },
        {
          "heading": "الإلغاء",
          "body": "سياسة الإلغاء كتبين المدة والشروط: مرنة (إلغاء مجاني حتى 48 ساعة قبل الاستلام)، معتدلة (حتى 7 أيام)، ولا صارمة (ماكاينش إلغاء من بعد التأكيد).",
          "ask": "واش كاين شي رسم على الإلغاء؟ وإلا تأخرت الطيارة ولا تبدل الموعد، شنو كيوقع؟"
        },
        {
          "heading": "الوثائق",
          "body": "الوثائق كتعرضها للوكالة فعين المكان قبل التسليم، ماشي فالموقع: رخصة السياقة وبطاقة التعريف الوطنية. إلا كنت أجنبي، سول الوكالة واش جواز السفر كافي قبل ما تحجز. المنصة ما كتطلبش منك تصيفط أي وثيقة."
        },
        {
          "heading": "الدفع",
          "body": "الضمان كيتخلص عند الوكالة، ماشي عند المنصة. ALTUSplace كيعرض ليك العرض والشروط، والاتفاق النهائي على التسليم كيكون مع الوكالة."
        }
      ],
      "checklistTitle": "لائحة الأسئلة قبل ما تخلص",
      "checklist": [
        "واش الضمان مكتوب بالدرهم وكيرجع كامل؟",
        "واش الكيلومترات محدودة ولا بلا حد، وشحال الكيلومتر الزايد؟",
        "واش الوقود عامر فعامر ولا نفس المستوى؟",
        "واش السن وسنوات الرخصة كافيين فيك؟",
        "واش التأمين شامل، وشحال الفرانشيز؟",
        "واش سياسة الإلغاء واضحة، وواش كاين شي رسم؟"
      ],
      "askLabel": "سول قبل ما تحجز",
      "ctaTitle": "شوف العروض وقارن الشروط",
      "ctaBody": "كل سيارة فـ ALTUSplace كتبين الضمان، الكيلومترات، الوقود، السن وسياسة الإلغاء قبل ما تحجز.",
      "ctaLabel": "شوف السيارات المتاحة",
      "backLabel": "رجع للمدونة",
      "publishedLabel": "نشر فـ",
      "disclaimer": "هادشي معلومات عامة على الشروط اللي كتحطها الوكالة، ماشي استشارة قانونية. اللي كيحبسك هو العقد ديال الوكالة، والنص الرسمي للقانون 31.08 هو المرجع.",
      "sourcesTitle": "المصادر",
      "sources": [
            {
                  "label": "القانون 31.08 — المواد 3 و8 و9 (الإعلام، العقد المكتوب، الشروط الواضحة)، النص الكامل، بوابة وزارة العدل",
                  "href": "https://adala.justice.gov.ma/api/uploads/2024/03/01/protection%20de%20consommateur-1709283839988.pdf"
            },
            {
                  "label": "القانون 31.08 — النص الكامل، صيغة محينة (الأمانة العامة للحكومة)",
                  "href": "https://documentationjuridiquemarocaine.gov.ma/telecharger-gratuitement/48"
            },
            {
                  "label": "القانون 31.08 — النص الفرنسي (PDF)",
                  "href": "https://www.dgssi.gov.ma/sites/default/files/legislative/brochure/2024-07/law%2031-08%20in%20french.pdf"
            }
      ]
    },
    "fr": {
      "title": "Conditions de location d'une voiture au Maroc : ce qu'il faut lire",
      "description": "Caution, franchise, kilométrage, carburant, âge minimum et politique d'annulation : ce que veut dire chaque ligne d'un contrat de location au Maroc, et où la lire sur ALTUSplace avant de réserver.",
      "kicker": "Guide location",
      "heading": "Ce qu'il faut lire dans les conditions avant de réserver une voiture",
      "intro": "Le prix par jour n'est pas le vrai prix de la location. La caution, la franchise, le kilométrage, le carburant, l'âge du conducteur et la politique d'annulation changent d'une agence à l'autre, et c'est ce qui décide de la facture finale. Sur ALTUSplace, chaque page de voiture affiche les conditions de l'agence avant la réservation. Voici ce que veut dire chaque ligne, et les questions à poser.",
      "sections": [
        {
          "heading": "La caution",
          "body": "Un montant remboursable, réglé à l'agence et restitué après le retour du véhicule sans dommage. Le montant est affiché en dirhams sur la page de la voiture, avant même d'entrer dans la réservation.",
          "ask": "La caution se règle en espèces ou par carte ? Combien de temps met-elle à revenir après le retour ?",
          "related": {"label": "Location sans caution : comment fonctionne le dépôt", "href": "/blog/location-voiture-sans-caution"}
        },
        {
          "heading": "La franchise",
          "body": "Le montant maximal qui reste à votre charge en cas de sinistre, même avec une assurance tous risques. Elle figure sur la page de la voiture et dans le contrat avant signature.",
          "ask": "L'assurance couvre-t-elle le vitrage et les pneus ? Existe-t-il une extension qui réduit la franchise ?"
        },
        {
          "heading": "Le kilométrage",
          "body": "Certaines offres sont limitées (un nombre de kilomètres par jour), d'autres sont illimitées. Si vous comptez beaucoup rouler, c'est la ligne qui change le prix.",
          "ask": "Combien coûte le kilomètre supplémentaire, et le décompte se fait-il sur toute la durée de la location ?"
        },
        {
          "heading": "Le carburant",
          "body": "La règle habituelle : le véhicule se prend plein et se rend plein. Certaines agences demandent de rendre le véhicule au même niveau, d'autres facturent le manque.",
          "ask": "Le niveau de carburant est-il écrit au contrat ? Y a-t-il une carte carburant de l'agence, et quelles stations l'acceptent ?"
        },
        {
          "heading": "Âge et ancienneté du permis",
          "body": "Chaque offre indique l'âge minimum du conducteur et le nombre d'années de permis exigé. Les deux apparaissent sur la page de la voiture.",
          "ask": "Le permis étranger est-il accepté ? Un supplément s'applique-t-il aux conducteurs de moins de 25 ans ?"
        },
        {
          "heading": "L'annulation",
          "body": "La politique d'annulation donne le délai et les conditions : souple (annulation gratuite jusqu'à 48 heures avant la prise en charge), modérée (jusqu'à 7 jours) ou stricte (plus d'annulation une fois confirmée).",
          "ask": "Y a-t-il des frais d'annulation ? Et si le vol est retardé ou la date change, que se passe-t-il ?"
        },
        {
          "heading": "Les documents",
          "body": "Les documents se présentent à l'agence, en personne, avant la remise — pas sur le site : permis de conduire et carte d'identité nationale. Si vous êtes étranger, demandez à l'agence si le passeport suffit avant de réserver. La plateforme ne demande l'envoi d'aucun document."
        },
        {
          "heading": "Le paiement",
          "body": "La caution se règle à l'agence, pas sur la plateforme. ALTUSplace présente l'offre et ses conditions ; l'accord final à la remise se fait avec l'agence."
        }
      ],
      "checklistTitle": "Les questions à poser avant de payer",
      "checklist": [
        "La caution est-elle écrite en dirhams et entièrement remboursable ?",
        "Kilométrage limité ou illimité, et à quel prix le kilomètre en plus ?",
        "Carburant plein-plein ou même niveau ?",
        "L'âge minimum et l'ancienneté du permis me conviennent-ils ?",
        "L'assurance est-elle tous risques, et quelle est la franchise ?",
        "La politique d'annulation est-elle claire, avec ou sans frais ?"
      ],
      "askLabel": "À demander avant de réserver",
      "ctaTitle": "Voir les offres et comparer les conditions",
      "ctaBody": "Chaque voiture sur ALTUSplace affiche la caution, le kilométrage, le carburant, l'âge minimum et l'annulation avant la réservation.",
      "ctaLabel": "Voir les voitures disponibles",
      "backLabel": "Retour au blog",
      "publishedLabel": "Publié le",
      "disclaimer": "Informations générales sur les conditions fixées par l'agence, pas un conseil juridique. Ce qui vous engage, c'est le contrat de l'agence, et le texte officiel de la loi 31-08 fait foi.",
      "sourcesTitle": "Sources",
      "sources": [
            {
                  "label": "Loi 31-08 — articles 3, 8 et 9 (information, contrat écrit, clauses claires), texte intégral, portail du ministère de la Justice",
                  "href": "https://adala.justice.gov.ma/api/uploads/2024/03/01/protection%20de%20consommateur-1709283839988.pdf"
            },
            {
                  "label": "Loi 31-08 — texte consolidé (Secrétariat général du gouvernement)",
                  "href": "https://documentationjuridiquemarocaine.gov.ma/telecharger-gratuitement/48"
            },
            {
                  "label": "Loi 31-08 — texte français (PDF)",
                  "href": "https://www.dgssi.gov.ma/sites/default/files/legislative/brochure/2024-07/law%2031-08%20in%20french.pdf"
            }
      ]
    },
    "en": {
      "title": "Car rental terms in Morocco: what to read before you book",
      "description": "Deposit, excess, mileage, fuel, minimum age and cancellation policy: what each line of a Moroccan rental agreement means, and where ALTUSplace shows it before you book.",
      "kicker": "Rental guide",
      "heading": "What to read in the terms before you book a car",
      "intro": "The daily price is not the real price of a rental. The deposit, the excess, the mileage, the fuel rule, the driver's age and the cancellation policy change from one agency to the next, and they decide the final bill. On ALTUSplace every car page shows the agency's terms before you book. Here is what each line means, and what to ask.",
      "sections": [
        {
          "heading": "The deposit",
          "body": "A refundable amount, paid at the agency and returned after the car comes back with no damage. The amount is shown in dirhams on the car page, before you even start booking.",
          "ask": "Is the deposit paid in cash or by card? How long does it take to come back after the return?",
          "related": {"label": "Renting without a deposit: how the hold works", "href": "/blog/location-voiture-sans-caution"}
        },
        {
          "heading": "The excess",
          "body": "The most you pay towards damage in case of an incident, even with full insurance. It appears on the car page and in the contract before you sign.",
          "ask": "Does the insurance cover glass and tyres? Is there an extension that lowers the excess?"
        },
        {
          "heading": "Mileage",
          "body": "Some offers are limited (a number of kilometres per day), others are unlimited. If you plan to drive a lot, this line alone changes the price.",
          "ask": "What does an extra kilometre cost, and is the count taken over the whole rental or per day?"
        },
        {
          "heading": "Fuel",
          "body": "The usual rule: take it full, return it full. Some agencies ask for the same level you found, others charge for the difference.",
          "ask": "Is the fuel level written in the contract? Is there an agency fuel card, and which stations accept it?"
        },
        {
          "heading": "Age and licence",
          "body": "Every offer states the minimum driver age and the number of years the licence must have been held. Both are on the car page.",
          "ask": "Is a foreign licence accepted? Is there a young-driver surcharge under 25?"
        },
        {
          "heading": "Cancellation",
          "body": "The cancellation policy gives the deadline and the terms: flexible (free up to 48 hours before pickup), moderate (up to 7 days) or strict (no cancellation once confirmed).",
          "ask": "Is there a cancellation fee? If the flight is delayed or the date changes, what happens?"
        },
        {
          "heading": "Documents",
          "body": "The documents are shown to the agency in person before handover, not on the site: driving licence and national ID card. If you are a foreign visitor, ask the agency whether a passport is enough before you book. The platform asks for no document to be sent."
        },
        {
          "heading": "Payment",
          "body": "The deposit is paid at the agency, not on the platform. ALTUSplace shows the offer and its terms; the final agreement at handover is with the agency."
        }
      ],
      "checklistTitle": "Questions to ask before you pay",
      "checklist": [
        "Is the deposit written in dirhams and fully refundable?",
        "Limited or unlimited mileage, and what does an extra kilometre cost?",
        "Full-to-full fuel, or the same level?",
        "Do the minimum age and licence requirements fit me?",
        "Is the insurance comprehensive, and what is the excess?",
        "Is the cancellation policy clear, with or without a fee?"
      ],
      "askLabel": "Ask before you book",
      "ctaTitle": "See the offers and compare the terms",
      "ctaBody": "Every car on ALTUSplace shows the deposit, mileage, fuel, minimum age and cancellation policy before you book.",
      "ctaLabel": "See available cars",
      "backLabel": "Back to the blog",
      "publishedLabel": "Published",
      "disclaimer": "General information about the terms an agency sets, not legal advice. What binds you is the agency's contract, and the official text of law 31-08 governs.",
      "sourcesTitle": "Sources",
      "sources": [
            {
                  "label": "Law 31-08 — articles 3, 8 and 9 (information, written contract, clear clauses), full text, Ministry of Justice portal",
                  "href": "https://adala.justice.gov.ma/api/uploads/2024/03/01/protection%20de%20consommateur-1709283839988.pdf"
            },
            {
                  "label": "Law 31-08 — consolidated text (Secrétariat général du gouvernement)",
                  "href": "https://documentationjuridiquemarocaine.gov.ma/telecharger-gratuitement/48"
            },
            {
                  "label": "Law 31-08 — French text (PDF)",
                  "href": "https://www.dgssi.gov.ma/sites/default/files/legislative/brochure/2024-07/law%2031-08%20in%20french.pdf"
            }
      ]
    }
  },
  "reserver-voiture-en-ligne-maroc": {
    "ar": {
      "title": "كيفاش تحجز سيارة أونلاين فالمغرب: الخطوات من البحث حتى الاستلام",
      "description": "دليل عملي لخطوات الحجز فـ ALTUSplace: اختيار السيارة والتواريخ، قراية الشروط، الوثائق اللي كتعرضها للوكالة فعين المكان، التأكيد الفوري ولا طلب الحجز، والضمان اللي كيتخلص عند الوكالة.",
      "kicker": "دليل الحجز",
      "heading": "كيفاش كتحجز سيارة: الخطوات واحدة بواحدة",
      "intro": "الحجز أونلاين كيخاف منو الناس حيت ما كيعرفوش شنو غادي يوقع من بعد ما يدقو على الزر. هنا الخطوات بالترتيب، وشنو كيتوقع منك فكل واحدة، وشنو كيوقع من بعد ما تصيفط الطلب.",
      "steps": [
        {
          "title": "اختار المدينة والتواريخ",
          "body": "من صفحة البحث كتختار المدينة ونوع العرض (سيارة ولا عقار) والتواريخ. النتائج كتبين غير العروض اللي كاينة فداك المجال، وكل عرض كيبين الثمن فالنهار وشنو كاين فيه."
        },
        {
          "title": "قرا الشروط فصفحة السيارة",
          "body": "قبل ما تحجز، صفحة كل سيارة كتبين الضمان، الفرانشيز، الكيلومترات، الوقود، السن الأدنى، سنوات الرخصة وسياسة الإلغاء. هاد الشروط ديال الوكالة، وماشي ديال المنصة."
        },
        {
          "title": "عمر المعطيات ديال الحجز",
          "body": "كتحدد تاريخ الاستلام والإرجاع وكتزيد أي إضافة كتختارها. المجموع كيتحسب قبل ما تصيفط، باش تعرف شحال غادي تخلص بلا مفاجآت."
        },
        {
          "title": "الوثائق فعين المكان",
          "body": "قبل تسليم السيارة، يعرض الزبون رخصة السياقة والبطاقة الوطنية أو جواز السفر على الوكالة مباشرة، في عين المكان. المنصة ما كتاخدش هاد الوثائق، ما كتخزنهاش، وما كتطلبش من الزبون يرفع أي صورة ديالها."
        },
        {
          "title": "تأكيد فوري ولا طلب حجز",
          "body": "كل وكالة كتحدد: يا إما التأكيد فوري — الحجز كيتأكد دغيا من بعد ما تصيفط، يا إما طلب حجز — الوكالة كتأكد قبل التسليم. الحالتين مكتوبين فصفحة السيارة قبل ما تبدا."
        },
        {
          "title": "الدفع والضمان عند الوكالة",
          "body": "المنصة ماكتاخذش الفلوس: الكراء والضمان كيتخلصو مباشرة مع الوكالة عند التسليم، والضمان كيرجع من بعد إرجاع السيارة بلا ضرر."
        },
        {
          "title": "من بعد الحجز",
          "body": "كتوصلك صفحة فيها رقم الحجز (بصيغة ALT-…) وملخص الطلب، وكتلقى الحجز فـ«حجوزاتي». التواصل مع الوكالة كيكون فخيط رسائل خاص بكل حجز."
        }
      ],
      "notesTitle": "جوج حوايج خاصك تعرفهم",
      "notes": [
        "إلا ما عندكش حساب، تقدر تصيفط طلب معلومات للوكالة بلا وثائق وبلا تسجيل حجز — مفيد إلا بغيت تسول قبل ما تخلص.",
        "الوثائق كتعرضها للوكالة فعين المكان قبل التسليم. المنصة ما كتاخدهاش وما كتخزنهاش، وما كتطلبش منك تصيفط أي صورة."
      ],
      "ctaTitle": "واجد تجرب؟",
      "ctaBody": "شوف العروض المتاحة، وقرا الشروط فصفحة كل سيارة قبل ما تحجز.",
      "ctaLabel": "شوف السيارات المتاحة",
      "termsLabel": "قرا دليل الشروط",
      "backLabel": "رجع للمدونة",
      "publishedLabel": "نشر فـ"
    },
    "fr": {
      "title": "Réserver une voiture en ligne au Maroc : les étapes, du choix à la remise",
      "description": "Guide pratique des étapes de réservation sur ALTUSplace : choisir la voiture et les dates, lire les conditions, les documents présentés à l'agence en personne, confirmation immédiate ou demande, et caution réglée à l'agence.",
      "kicker": "Guide réservation",
      "heading": "Réserver une voiture : les étapes, une par une",
      "intro": "Réserver en ligne fait hésiter parce qu'on ne sait pas ce qui se passe après le clic. Voici les étapes dans l'ordre, ce qui est attendu de vous à chacune, et ce qui arrive une fois la demande envoyée.",
      "steps": [
        {
          "title": "Choisir la ville et les dates",
          "body": "Depuis la recherche, vous choisissez la ville, le type d'offre (voiture ou bien) et les dates. Les résultats ne montrent que les offres disponibles sur ce créneau, avec le prix par jour et ce qui est inclus."
        },
        {
          "title": "Lire les conditions sur la page de la voiture",
          "body": "Avant de réserver, chaque page affiche la caution, la franchise, le kilométrage, le carburant, l'âge minimum, l'ancienneté du permis et la politique d'annulation. Ces conditions sont celles de l'agence, pas celles de la plateforme."
        },
        {
          "title": "Renseigner la réservation",
          "body": "Vous fixez la prise en charge et le retour et ajoutez les options choisies. Le total est calculé avant l'envoi, pour savoir ce que vous payez sans surprise."
        },
        {
          "title": "Les documents, en personne",
          "body": "Avant la remise du véhicule, le client présente son permis de conduire et sa carte d'identité nationale ou son passeport directement à l'agence, en personne. La plateforme ne reçoit pas ces documents, ne les conserve pas et ne demande aucune image."
        },
        {
          "title": "Confirmation immédiate ou demande",
          "body": "Chaque agence choisit : soit confirmation immédiate — la réservation est validée dès l'envoi, soit demande de réservation — l'agence confirme avant la remise. Les deux cas sont indiqués sur la page de la voiture."
        },
        {
          "title": "Paiement et caution à l'agence",
          "body": "La plateforme n'encaisse pas l'argent : la location et la caution se règlent directement avec l'agence à la remise, et la caution est restituée après le retour du véhicule sans dommage."
        },
        {
          "title": "Après la réservation",
          "body": "Une page affiche la référence (au format ALT-…) et le récapitulatif, et la réservation apparaît dans « Mes réservations ». Les échanges avec l'agence passent par une messagerie propre à chaque réservation."
        }
      ],
      "notesTitle": "Deux choses à savoir",
      "notes": [
        "Sans compte, vous pouvez envoyer une simple demande d'information à l'agence, sans documents et sans créer de réservation — utile pour poser une question avant de payer.",
        "Les documents sont présentés à l'agence en personne avant la remise. La plateforme ne les reçoit pas, ne les conserve pas et ne demande aucune image."
      ],
      "ctaTitle": "Prêt à essayer ?",
      "ctaBody": "Voyez les offres disponibles et lisez les conditions sur la page de chaque voiture avant de réserver.",
      "ctaLabel": "Voir les voitures disponibles",
      "termsLabel": "Lire le guide des conditions",
      "backLabel": "Retour au blog",
      "publishedLabel": "Publié le"
    },
    "en": {
      "title": "Booking a car online in Morocco: the steps, from search to handover",
      "description": "A practical walkthrough of booking on ALTUSplace: choosing the car and dates, reading the terms, the documents shown to the agency in person, instant confirmation or a request, and the deposit settled at the agency.",
      "kicker": "Booking guide",
      "heading": "Booking a car: the steps, one by one",
      "intro": "People hesitate to book online because they do not know what happens after the button. Here are the steps in order, what is expected of you at each one, and what happens once the request is sent.",
      "steps": [
        {
          "title": "Pick the city and the dates",
          "body": "From search you choose the city, the type of listing (car or property) and the dates. Results show only what is available for that window, with the daily price and what is included."
        },
        {
          "title": "Read the terms on the car page",
          "body": "Before booking, each car page shows the deposit, the excess, the mileage, the fuel rule, the minimum age, the licence years and the cancellation policy. Those are the agency's terms, not the platform's."
        },
        {
          "title": "Fill in the booking",
          "body": "You set the pickup and return dates and add any options you choose. The total is calculated before you send, so there is no surprise at the end."
        },
        {
          "title": "The documents, in person",
          "body": "Before the vehicle is handed over, the customer presents their driving licence and their national identity card or passport directly to the agency, in person. The platform does not receive these documents, does not store them, and asks for no image of them."
        },
        {
          "title": "Instant confirmation or a request",
          "body": "Each agency sets this: either instant confirmation — the booking is confirmed as soon as you send it, or request to book — the agency confirms before handover. Both are stated on the car page."
        },
        {
          "title": "Payment and deposit at the agency",
          "body": "The platform does not take the money: the rental and the deposit are settled directly with the agency at handover, and the deposit comes back after the car is returned with no damage."
        },
        {
          "title": "After the booking",
          "body": "A page shows your reference (ALT-…) and the summary, and the booking appears under My bookings. Messages with the agency go through a thread for that booking."
        }
      ],
      "notesTitle": "Two things to know",
      "notes": [
        "Without an account you can send a lightweight inquiry to the agency, with no documents and no booking record — useful for asking a question before you pay.",
        "The documents are shown to the agency in person before handover. The platform does not receive them, does not store them, and asks for no image."
      ],
      "ctaTitle": "Ready to try it?",
      "ctaBody": "See the available offers and read the terms on each car page before you book.",
      "ctaLabel": "See available cars",
      "termsLabel": "Read the terms guide",
      "backLabel": "Back to the blog",
      "publishedLabel": "Published"
    }
  },
  "preparer-agence-location-altusplace": {
    "ar": {
      "title": "شنو خاصك تحضر قبل ما تسجل وكالتك",
      "description": "لائحة عملية للوكالة: المعلومات ديال الوكالة، وشنو خاصك لكل سيارة (الموديل، الثمن، الضمان، الكيلومترات، الوقود، السن، الإلغاء)، وشنو كتلقى فلوحة الوكالة من بعد التسجيل.",
      "kicker": "دليل الوكالات",
      "heading": "شنو خاصك تحضر قبل ما تسجل وكالتك",
      "intro": "التسجيل بوحدو ما كيكفي: اللي كيدير الفرق هو المعلومات اللي كتعمرها لكل سيارة. إلا حضرت هاد اللائحة قبل ما تبدا، التسجيل كياخد دقايق، والعروض ديالك كتكون واضحة للزبون من أول نظرة.",
      "blocks": [
        {
          "title": "1. معلومات الوكالة",
          "body": "الاسم التجاري، المدينة، ووصف قصير للخدمة ديالك. هادشي كيبان فالصفحة العامة ديال الوكالة اللي كيقدر الزبون يشوفها قبل ما يحجز."
        },
        {
          "title": "2. لكل سيارة: المعلومات الأساسية",
          "body": "هادي اللي كتكتبها مرة وحدة وكتعاودها لكل سيارة فالمجموعة:",
          "items": [
            "اسم الموديل والماركة (مثال: Dacia Logan، Renault)",
            "فئة المركبة (اقتصادية، عائلية، رباعية الدفع…)",
            "الثمن فالنهار بالدرهم",
            "المدينة اللي كتخدم فيها",
            "ناقل الحركة (يدوي ولا أوتوماتيك) ونوع الوقود",
            "صورة رئيسية واضحة للسيارة"
          ]
        },
        {
          "title": "3. الشروط ديال كل سيارة",
          "body": "هاد البنود هي اللي كتنقص الأسئلة قبل الحجز، وكتحمي الزبون والوكالة بجوج. كلها كتتعمر فبطاقة السيارة:",
          "items": [
            "الضمان بالدرهم، والفرانشيز",
            "الكيلومترات: محدودة (وكم فالنهار) ولا بلا حد",
            "سياسة الوقود: عامر فعامر ولا نفس المستوى",
            "السن الأدنى للسائق وأقدمية الرخصة بالسنين",
            "سياسة الإلغاء: مرنة، معتدلة ولا صارمة",
            "طريقة التأكيد: فوري ولا طلب حجز كتأكدوه نتوما"
          ]
        },
        {
          "title": "4. شنو كتلقى فلوحة الوكالة",
          "body": "من بعد التسجيل، اللوحة كتعطيك أدوات الخدمة اليومية: حجب التواريخ اللي السيارة فيها محجوزة ولا خارج الخدمة، مزامنة التقويم (iCal) باش تمنع الحجز المزدوج، وإحصائيات لكل سيارة (المشاهدات، النقرات، الحجوزات)."
        },
        {
          "title": "5. الحجوزات والرسائل",
          "body": "كل حجز كيوصلك بطلب ديالو، وكل حجز عندو خيط رسائل خاص بيه مع الزبون — باش الأسئلة ديال التسليم تبقى فبلاصة وحدة، ماشي فواتساب ديال الموظفين."
        }
      ],
      "notesTitle": "جوج نصائح من الداخل",
      "notes": [
        "الشروط الواضحة كتنقص الأسئلة: العروض اللي فيها الضمان والكيلومترات مكتوبين كيتوصلو لأسئلة أقل قبل الحجز.",
        "الجواب بسرعة على الطلبات كيبان فالسمعة ديال الوكالة عند الزبون، حتى قبل ما يشوف السيارة."
      ],
      "ctaTitle": "واجد تبدا؟",
      "ctaBody": "التسجيل كيتدار من صفحة «كن شريك»، ومن بعد كتزيد السيارات ديالك من لوحة الوكالة.",
      "ctaLabel": "سجل وكالتك",
      "backLabel": "رجع للمدونة",
      "publishedLabel": "نشر فـ"
    },
    "fr": {
      "title": "Préparer l'inscription de votre agence",
      "description": "Une liste pratique pour l'agence : les informations de l'agence, ce qu'il faut pour chaque voiture (modèle, prix, caution, kilométrage, carburant, âge, annulation) et ce que donne le tableau de bord après l'inscription.",
      "kicker": "Guide agences",
      "heading": "Ce qu'il faut préparer avant d'inscrire votre agence",
      "intro": "L'inscription seule ne suffit pas : ce qui fait la différence, ce sont les informations saisies pour chaque voiture. Préparez cette liste avant de commencer et l'inscription prend quelques minutes, avec des offres claires dès le premier coup d'œil.",
      "blocks": [
        {
          "title": "1. Les informations de l'agence",
          "body": "Le nom commercial, la ville et une courte description du service. Cela apparaît sur la page publique de l'agence, que le client peut consulter avant de réserver."
        },
        {
          "title": "2. Pour chaque voiture : l'essentiel",
          "body": "À saisir une fois, puis à répéter pour chaque véhicule de votre flotte :",
          "items": [
            "Le modèle et la marque (par exemple : Dacia Logan, Renault)",
            "La catégorie (économique, familiale, 4x4…)",
            "Le prix par jour en dirhams",
            "La ville où vous opérez",
            "La boîte (manuelle ou automatique) et le carburant",
            "Une photo principale nette du véhicule"
          ]
        },
        {
          "title": "3. Les conditions de chaque voiture",
          "body": "Ce sont ces lignes qui suppriment les questions avant la réservation, et qui protègent le client comme l'agence. Elles se saisissent sur la fiche du véhicule :",
          "items": [
            "La caution en dirhams, et la franchise",
            "Le kilométrage : limité (et combien de km par jour) ou illimité",
            "La politique carburant : plein-plein ou même niveau",
            "L'âge minimum du conducteur et l'ancienneté du permis",
            "La politique d'annulation : souple, modérée ou stricte",
            "Le mode de confirmation : immédiat ou demande à valider par vous"
          ]
        },
        {
          "title": "4. Ce que donne le tableau de bord",
          "body": "Après l'inscription, le tableau de bord fournit les outils du quotidien : bloquer les dates où la voiture est louée ou hors service, synchroniser le calendrier (iCal) pour éviter la double réservation, et des statistiques par voiture (vues, clics, réservations)."
        },
        {
          "title": "5. Réservations et messages",
          "body": "Chaque réservation arrive avec sa demande, et chaque réservation a son fil de messages avec le client — les questions de remise restent au même endroit, pas sur le WhatsApp d'un employé."
        }
      ],
      "notesTitle": "Deux conseils",
      "notes": [
        "Des conditions explicites réduisent les questions : les offres qui affichent caution et kilométrage reçoivent moins de questions avant réservation.",
        "Répondre vite aux demandes se voit dans la relation client, avant même la remise du véhicule."
      ],
      "ctaTitle": "Prêt à commencer ?",
      "ctaBody": "L'inscription se fait depuis la page « Devenir partenaire », puis vous ajoutez vos voitures depuis le tableau de bord.",
      "ctaLabel": "Inscrire mon agence",
      "backLabel": "Retour au blog",
      "publishedLabel": "Publié le"
    },
    "en": {
      "title": "What to prepare before you register your agency",
      "description": "A practical checklist for the agency: your agency details, what each car needs (model, price, deposit, mileage, fuel, age, cancellation) and what the dashboard gives you after you register.",
      "kicker": "Agency guide",
      "heading": "What to prepare before you register your agency",
      "intro": "Registering alone is not enough: what makes the difference is the information you fill in for each car. Prepare this list first and registration takes minutes, with offers a customer understands at a glance.",
      "blocks": [
        {
          "title": "1. Your agency details",
          "body": "Trading name, city and a short description of the service. This is what shows on the public agency page a customer can read before booking."
        },
        {
          "title": "2. For each car: the basics",
          "body": "Entered once, then repeated for every vehicle in your fleet:",
          "items": [
            "Model and brand (for example Dacia Logan, Renault)",
            "Category (economy, family, 4x4…)",
            "Daily price in dirhams",
            "The city you operate in",
            "Gearbox (manual or automatic) and fuel type",
            "One clear main photo of the car"
          ]
        },
        {
          "title": "3. Each car's terms",
          "body": "These lines are what remove the questions before booking, and they protect both the customer and the agency. They are filled in on the car's record:",
          "items": [
            "Deposit in dirhams, and the excess",
            "Mileage: limited (and how many km per day) or unlimited",
            "Fuel policy: full-to-full or same level",
            "Minimum driver age and how long the licence must have been held",
            "Cancellation policy: flexible, moderate or strict",
            "Confirmation: instant, or a request you approve"
          ]
        },
        {
          "title": "4. What the dashboard gives you",
          "body": "After registering, the dashboard carries the daily work: block the dates a car is rented or off the road, sync the calendar (iCal) so a car cannot be double-booked, and see stats per car (views, clicks, bookings)."
        },
        {
          "title": "5. Bookings and messages",
          "body": "Each booking arrives with its request, and each booking has its own message thread with the customer — handover questions stay in one place instead of an employee's WhatsApp."
        }
      ],
      "notesTitle": "Two things from the inside",
      "notes": [
        "Explicit terms cut questions: offers that show deposit and mileage get fewer questions before booking.",
        "Answering requests quickly shows in how the customer reads the agency, before they even see the car."
      ],
      "ctaTitle": "Ready to start?",
      "ctaBody": "Registration happens on the Become a partner page; you then add your cars from the agency dashboard.",
      "ctaLabel": "Register my agency",
      "backLabel": "Back to the blog",
      "publishedLabel": "Published"
    }
  },
  "permis-etranger-location-voiture-maroc": {
    "ar": {
      "title": "الرخصة الأجنبية وكراء السيارة فالمغرب: شنو كيقول القانون",
      "description": "المادة 2 من مدونة السير (القانون 52.05): الرخصة الوطنية الأجنبية السارية كتسمح بالسواقة فالمغرب حتى سنة، وشروطها للمغاربة القاطنين بالخارج وللسواق الأجانب، وشنو كتزيد الوكالة من عندها.",
      "kicker": "دليل السواقة",
      "heading": "الرخصة الأجنبية وكراء السيارة فالمغرب",
      "intro": "سؤال كيتسولو السواح والمغاربة القاطنين بالخارج قبل ما يحجزو: واش الرخصة ديالي كافية؟ الجواب كاين فمدونة السير، وهاد الصفحة كتنقل ليك النص وشنو كتزيد الوكالة فوقو.",
      "blocks": [
        {
          "heading": "شنو كتقول المادة 2 من مدونة السير",
          "body": "القانون رقم 52.05 (مدونة السير على الطرق) كيعطي استثناء من القاعدة العامة: الرخصة الأجنبية السارية كتسمح بالسواقة فالمغرب، ولكن بمدة محددة:",
          "items": [
            "المغاربة القاطنين بالخارج: حتى سنة واحدة كحد أقصى ابتداء من إقامتهم بالمغرب، برخصة مسلمة بالخارج وسارية الصلاحية.",
            "السواق من جنسية أجنبية: برخصة مسلمة بالخارج وسارية الصلاحية، ولكن فقط حتى سنة من تاريخ إقامتهم المؤقتة بالمغرب كما هي محددة فالنصوص ديال الدخول والإقامة."
          ]
        },
        {
          "heading": "من بعد هاد المدة",
          "body": "المادة 3 كتبين بلي السواق اللي عندهم رخصة مسلمة بالخارج، من بعد ما تنتهي المدة اللي فالمادة 2، خاصهم يتقدمو لامتحانات الحصول على رخصة السياقة المغربية. يعني المدة ماشي غير شكل: هي حد كيتحسب من الإقامة."
        },
        {
          "heading": "الرخصة الدولية ديال السواقة",
          "body": "المادة 4 كتشير للرخصة الدولية اللي كتتسلم وفق الاتفاقية الدولية للسير على الطرق. هي وثيقة أخرى، ماشي بديل للرخصة الوطنية. إلا كانت الوكالة كتطلبها ولا كتطلب ترجمة، هادشي كيبان فالشروط ديالها — سول قبل ما تحجز."
        },
        {
          "heading": "شنو كتزيد الوكالة فوق القانون",
          "body": "القانون كيحط الحد العام، والوكالة كتحط شروطها: السن الأدنى للسواق، عدد سنوات الرخصة، والوثائق اللي كتطلب. هاد الشروط كتبان فصفحة كل سيارة قبل ما تحجز:",
          "items": [
            "السن الأدنى للسائق وأقدمية الرخصة بالسنين — مكتوبين فصفحة السيارة.",
            "الوثائق اللي كتعرضها للوكالة فعين المكان قبل التسليم: رخصة السياقة وبطاقة التعريف الوطنية ولا جواز السفر.",
            "إلا كانت الرخصة ديالك ماشي بالحروف اللاتينية، سول الوكالة واش كتطلب ترجمة ولا رخصة دولية."
          ]
        },
        {
          "heading": "قبل ما تحجز: أربع نقط",
          "body": "باش ما تتفاجأش فالتسليم، تأكد من هادشي قبل ما تصيفط الطلب: الرخصة سارية الصلاحية، والصنف ديالها كيغطي السيارة، والسن ديالك كيدخل فالشرط، والمدة ديال الإقامة ديالك مازال ما فاتتش السنة إلا كنت كتسوق برخصة أجنبية."
        }
      ],
      "disclaimer": "هادشي معلومات عامة على النص القانوني، ماشي استشارة قانونية. النص الرسمي هو المرجع، وإلا كانت الحالة ديالك خاصة (إقامة، تحويل رخصة، صنف خاص) سول السلطة المختصة.",
      "sourcesTitle": "المصادر",
      "sources": [
        {
          "label": "مادة 2 من القانون 52.05 (نص محين، 11 غشت 2016)",
          "href": "https://madda.ma/ar/loi-52-05/2"
        },
        {
          "label": "مدونة السير على الطرق — النسخة الرسمية (PDF)",
          "href": "https://adala.justice.gov.ma/api/uploads/2024/02/07/%D9%85%D8%AF%D9%88%D9%86%D8%A9%20%D8%A7%D9%84%D8%B3%D9%8A%D8%B1%20%D8%B9%D9%84%D9%89%20%D8%A7%D9%84%D8%B7%D8%B1%D9%82_compressed%20%281%29-1707298759783.pdf"
        }
      ],
      "ctaTitle": "شوف السيارات المتاحة",
      "ctaBody": "كل صفحة سيارة كتبين السن الأدنى وأقدمية الرخصة، والوثائق كتعرضها للوكالة فحين الاستلام.",
      "ctaLabel": "شوف السيارات",
      "termsLabel": "دليل شروط الكراء",
      "backLabel": "رجع للمدونة",
      "publishedLabel": "نشر فـ"
    },
    "fr": {
      "title": "Permis étranger et location de voiture au Maroc : ce que dit la loi",
      "description": "Article 2 du code de la route (loi 52.05) : un permis national étranger en cours de validité permet de conduire au Maroc pendant un an au plus, pour les Marocains résidant à l'étranger comme pour les conducteurs étrangers, et ce que l'agence ajoute.",
      "kicker": "Guide conduite",
      "heading": "Permis étranger et location de voiture au Maroc",
      "intro": "C'est la question que posent les visiteurs et les Marocains résidant à l'étranger avant de réserver : mon permis suffit-il ? La réponse est dans le code de la route ; cette page cite le texte et dit ce que l'agence ajoute par-dessus.",
      "blocks": [
        {
          "heading": "Ce que dit l'article 2 du code de la route",
          "body": "La loi 52.05 (code de la route) prévoit une exception à la règle générale : un permis étranger en cours de validité permet de conduire au Maroc, mais pour une durée limitée :",
          "items": [
            "Marocains résidant à l'étranger : un an au maximum à compter de leur résidence au Maroc, avec un permis délivré à l'étranger et en cours de validité.",
            "Conducteurs de nationalité étrangère : avec un permis délivré à l'étranger et en cours de validité, mais seulement pendant un an à compter de leur résidence temporaire au Maroc, telle que définie par les textes sur l'entrée et le séjour des étrangers."
          ]
        },
        {
          "heading": "Après ce délai",
          "body": "L'article 3 prévoit que les conducteurs titulaires d'un permis délivré à l'étranger doivent, une fois la durée de l'article 2 écoulée, se présenter aux examens du permis marocain. La durée n'est donc pas une formalité : elle se compte à partir de la résidence."
        },
        {
          "heading": "Le permis international",
          "body": "L'article 4 vise le permis international délivré conformément à la convention internationale sur la circulation routière. C'est un document distinct, pas un remplacement du permis national. Si l'agence l'exige, ou exige une traduction, cela figure dans ses conditions : demandez avant de réserver."
        },
        {
          "heading": "Ce que l'agence ajoute",
          "body": "La loi fixe le cadre général ; l'agence fixe ses conditions : âge minimum du conducteur, ancienneté du permis, documents demandés. Ces conditions figurent sur la page de chaque voiture avant la réservation :",
          "items": [
            "L'âge minimum et l'ancienneté du permis sont indiqués sur la page du véhicule.",
            "Les documents se présentent à l'agence en personne avant la remise : permis de conduire et carte d'identité ou passeport.",
            "Si votre permis n'est pas en caractères latins, demandez à l'agence si elle exige une traduction ou un permis international."
          ]
        },
        {
          "heading": "Avant de réserver : quatre points",
          "body": "Pour éviter la mauvaise surprise à la remise : vérifiez que le permis est en cours de validité, que sa catégorie couvre le véhicule, que votre âge respecte la condition, et que votre séjour n'a pas dépassé l'année si vous conduisez avec un permis étranger."
        }
      ],
      "disclaimer": "Ceci est une information générale sur le texte de loi, pas un conseil juridique. Le texte officiel fait foi ; pour une situation particulière (séjour, échange de permis, catégorie spécifique), adressez-vous à l'autorité compétente.",
      "sourcesTitle": "Sources",
      "sources": [
        {
          "label": "Article 2 de la loi 52.05 (texte consolidé, 11 août 2016)",
          "href": "https://madda.ma/ar/loi-52-05/2"
        },
        {
          "label": "Code de la route — version officielle (PDF)",
          "href": "https://adala.justice.gov.ma/api/uploads/2024/02/07/%D9%85%D8%AF%D9%88%D9%86%D8%A9%20%D8%A7%D9%84%D8%B3%D9%8A%D8%B1%20%D8%B9%D9%84%D9%89%20%D8%A7%D9%84%D8%B7%D8%B1%D9%82_compressed%20%281%29-1707298759783.pdf"
        }
      ],
      "ctaTitle": "Voir les voitures disponibles",
      "ctaBody": "Chaque page de voiture indique l'âge minimum et l'ancienneté du permis ; les documents se présentent à l'agence à la remise.",
      "ctaLabel": "Voir les voitures",
      "termsLabel": "Guide des conditions",
      "backLabel": "Retour au blog",
      "publishedLabel": "Publié le"
    },
    "en": {
      "title": "Driving on a foreign licence and renting a car in Morocco",
      "description": "Article 2 of the Moroccan road code (law 52.05): a valid foreign national licence allows driving in Morocco for up to one year, for Moroccans living abroad and for foreign drivers, plus what the agency adds on top.",
      "kicker": "Driving guide",
      "heading": "Foreign licence and renting a car in Morocco",
      "intro": "It is the question visitors and Moroccans living abroad ask before booking: is my licence enough? The answer is in the road code; this page quotes the text and says what the agency adds on top of it.",
      "blocks": [
        {
          "heading": "What article 2 of the road code says",
          "body": "Law 52.05 (road code) makes an exception to the general rule: a valid foreign licence allows you to drive in Morocco, but for a limited period:",
          "items": [
            "Moroccans living abroad: up to one year from their residence in Morocco, with a licence issued abroad and valid.",
            "Drivers of foreign nationality: with a licence issued abroad and valid, but only for one year from their temporary residence in Morocco as defined by the rules on entry and stay of foreigners."
          ]
        },
        {
          "heading": "After that period",
          "body": "Article 3 provides that drivers holding a licence issued abroad must, once the period in article 2 has run, sit the Moroccan licence exams. The period is not a formality: it runs from residence."
        },
        {
          "heading": "The international permit",
          "body": "Article 4 refers to the international driving permit issued under the international convention on road traffic. It is a separate document, not a replacement for the national licence. If the agency requires it, or requires a translation, that is in its conditions: ask before booking."
        },
        {
          "heading": "What the agency adds",
          "body": "The law sets the general frame; the agency sets its conditions: minimum driver age, how long the licence must have been held, and which documents it wants. Those are on each car page before you book:",
          "items": [
            "Minimum age and licence years are stated on the vehicle's page.",
            "The documents are shown to the agency in person before handover: driving licence, and ID card or passport.",
            "If your licence is not in Latin characters, ask the agency whether it needs a translation or an international permit."
          ]
        },
        {
          "heading": "Before you book: four checks",
          "body": "To avoid a surprise at handover: the licence is valid, its category covers the car, your age meets the condition, and your stay has not passed the one-year mark if you are driving on a foreign licence."
        }
      ],
      "disclaimer": "This is general information about the legal text, not legal advice. The official text governs; for a particular situation (residence, exchanging a licence, a specific category) ask the competent authority.",
      "sourcesTitle": "Sources",
      "sources": [
        {
          "label": "Article 2 of law 52.05 (consolidated text, 11 August 2016)",
          "href": "https://madda.ma/ar/loi-52-05/2"
        },
        {
          "label": "Road code — official version (PDF)",
          "href": "https://adala.justice.gov.ma/api/uploads/2024/02/07/%D9%85%D8%AF%D9%88%D9%86%D8%A9%20%D8%A7%D9%84%D8%B3%D9%8A%D8%B1%20%D8%B9%D9%84%D9%89%20%D8%A7%D9%84%D8%B7%D8%B1%D9%82_compressed%20%281%29-1707298759783.pdf"
        }
      ],
      "ctaTitle": "See the available cars",
      "ctaBody": "Every car page states the minimum age and the licence years; the documents are shown to the agency at handover.",
      "ctaLabel": "See the cars",
      "termsLabel": "Terms guide",
      "backLabel": "Back to the blog",
      "publishedLabel": "Published"
    }
  },
  "location-longue-duree-maroc": {
    "ar": {
      "title": "الكراء الطويل ديال العقار فالمغرب: شنو كيقول القانون 67.12",
      "description": "القانون 67.12 على الكراء السكني: العقد المكتوب وشنو خاصو يذكر، الكوسيون ما يفوقش شهرين وكيرجع فشهر، محضر الحالة، والإشعار بجوج شهور.",
      "kicker": "دليل الكراء الطويل",
      "heading": "الكراء الطويل ديال العقار: شنو كيقول القانون 67.12",
      "intro": "إلا كنت كتكري دار ولا شقة لمدة شهر ولا أكثر، القانون 67.12 هو اللي كينظم العلاقة بين المكري والمكتري. هاد الصفحة كتلخص النقط اللي كتهمك قبل ما تسيني، على أساس النص.",
      "blocks": [
        {
          "heading": "واش القانون 67.12 كيغطي الكراء ديالك؟",
          "body": "المادة 1 كتحدد المجال: القانون كيسري على كراء المحلات المعدة للسكن ولا للاستعمال المهني، مفروشة ولا غير مفروشة، إلا كانت مدة الكراء كتفوق 30 يوم. يعني الكراء ديال شهر ولا أكثر داخل فيه، والكراء ديال ليلتين ماشي داخل فيه."
        },
        {
          "heading": "العقد خاصو يكون مكتوب وبتاريخ ثابت",
          "body": "المادة 3 كتفرض عقد مكتوب بتاريخ ثابت، وكتحدد شنو خاصو يذكر بالخصوص:",
          "items": [
            "الاسم والعنوان وبطاقة التعريف ديال المكري والمكتري، ومعلومات الممثل إلا كان كاين.",
            "الاسم الكامل والعنوان ديال الشركة إلا كان واحد منهم شركة.",
            "وصف المحل والملحقات ديالو، والغرض من الكراء، والتجهيزات اللي كتستعمل من طرف المكتري.",
            "مبلغ الكراء وتاريخ الأداء، ونوع التكاليف اللي كيتحملها المكتري، وكيفاش كيتخلص الكراء والتكاليف.",
            "الالتزامات الخاصة ديال كل طرف."
          ]
        },
        {
          "heading": "الكوسيون: ما يفوقش شهرين وكيرجع فشهر",
          "body": "المادة 20 كتسمح للمكري يطلب كوسيون كضمانة، ولكن بحد: المبلغ ما يقدرش يفوق جوج شهور ديال الكراء. الكوسيون كيرجع فمدة شهر واحد من تاريخ تسليم المفاتيح، بعد ما كيتخصم اللي باقي على المكتري بشرط يكون مثبت. والطرفين يقدرو يتفقو باش الكوسيون يغطي كراء الشهور الأخيرة."
        },
        {
          "heading": "محضر الحالة: مكتوب ومفصل",
          "body": "المادة 7 كتطلب محضر حالة وقت التسليم ووقت الإرجاع، ويكون ملحق بالعقد. المادة 8 كتزيد: المحضر خاصو يكون مكتوب وبتاريخ ثابت، وفيه وصف مفصل ودقيق، بلا عبارات بحال «فأحسن حالة» ولا «حالة متوسطة». وإلا ما كانش المحضر، المكتري اللي سينا العقد كيتعبر باللي خاد المحل فحالة جيدة."
        },
        {
          "heading": "الإشعار بالخروج، والبيع",
          "body": "المادة 46 كتشترط على الإشعار اللي كيعطيه المكري: يذكر الأسباب، ويخص المحل كامل بملحقاتو، ويكون فيه إشعار مسبق بجوج شهور على الأقل. وفي حالة بيع العقار، المادة 4 كتقول باللي العقد كيبقى ساري بنفس الشروط، وخاص المكتري يتعلم بالبيع."
        }
      ],
      "disclaimer": "هادشي ملخص للمعلومات العامة على النص القانوني، ماشي استشارة قانونية. النص الرسمي المنشور فالجريدة الرسمية هو المرجع.",
      "sourcesTitle": "المصادر",
      "sources": [
        {
          "label": "القانون 67.12 — النص الكامل (ترجمة غير رسمية، PDF)",
          "href": "https://aute.gov.ma/s/a/library/2023-11-01/b941f00c-28f5-4a1c-8a0c-dcba0d7d0987.pdf"
        },
        {
          "label": "القانون 67.12 — النص العربي الرسمي، الجريدة الرسمية عدد 6208 (28 نونبر 2013)، صيغة محينة بتاريخ 21 فبراير 2019",
          "href": "https://adala.justice.gov.ma/api/uploads/2024/06/21/%D8%A7%D9%84%D9%85%D8%AD%D9%84%D8%A7%D8%AA%20%20%D8%A7%D9%84%D9%85%D9%87%D9%86%D9%8A%20(1)-1718975154075.pdf"
        }
      ],
      "ctaTitle": "عندك طلب كراء طويل؟",
      "ctaBody": "صيفط طلب واحد: نوع الكراء، المدينة، تاريخ البداية، المدة والميزانية. الطلب كيوصل لـ ALTUSplace اللي كتقلب ليك على عروض من الوكالات.",
      "ctaLabel": "صيفط طلب كراء طويل",
      "termsLabel": "دليل شروط الكراء",
      "backLabel": "رجع للمدونة",
      "publishedLabel": "نشر فـ"
    },
    "fr": {
      "title": "Location longue durée au Maroc : ce que dit la loi 67.12",
      "description": "Loi 67.12 sur les baux d'habitation : le contrat écrit et ses mentions obligatoires, la caution plafonnée à deux mois de loyer et rendue sous un mois, l'état des lieux, le préavis de deux mois.",
      "kicker": "Guide location longue durée",
      "heading": "Location longue durée : ce que dit la loi 67.12",
      "intro": "Si vous louez une maison ou un appartement pour un mois ou plus, c'est la loi 67.12 qui organise la relation entre bailleur et locataire. Cette page résume les points qui comptent avant de signer, d'après le texte.",
      "blocks": [
        {
          "heading": "La loi 67.12 couvre-t-elle votre location ?",
          "body": "L'article 1 délimite le champ : la loi s'applique aux baux de locaux à usage d'habitation ou professionnel, meublés ou non, dont la durée dépasse trente jours. Une location d'un mois ou plus entre dans le champ ; une location de deux nuits n'y entre pas."
        },
        {
          "heading": "Le contrat doit être écrit et daté",
          "body": "L'article 3 impose un acte écrit à date certaine, mentionnant notamment :",
          "items": [
            "Les nom, adresse et pièce d'identité du bailleur et du locataire, et les informations sur le mandataire s'il y en a un.",
            "La dénomination et le siège social lorsque l'une des parties est une personne morale.",
            "La désignation des locaux et de leurs dépendances, leur destination, et les équipements destinés à l'usage du locataire.",
            "Le montant du loyer et son échéance, la nature des charges supportées par le locataire, et le mode de paiement du loyer et des charges.",
            "Les obligations spécifiques de chaque partie."
          ]
        },
        {
          "heading": "La caution : deux mois au maximum, rendue sous un mois",
          "body": "L'article 20 permet au bailleur d'exiger une caution, avec un plafond : elle ne peut pas dépasser deux mois de loyer. Elle est restituée dans le mois qui suit la remise des clés, déduction faite des sommes encore dues et dûment établies. Les parties peuvent convenir de l'affecter aux derniers mois de loyer."
        },
        {
          "heading": "L'état des lieux : écrit et détaillé",
          "body": "L'article 7 exige un état des lieux à la remise et à la restitution, annexé au contrat. L'article 8 précise : écrit, à date certaine, avec une description détaillée et précise, sans formules comme « en excellent état » ou « état moyen ». À défaut d'état des lieux, le locataire qui signe le contrat est réputé avoir reçu les lieux en bon état d'usage."
        },
        {
          "heading": "Le congé, et la vente du bien",
          "body": "L'article 46 impose au congé donné par le bailleur d'indiquer les motifs, de porter sur l'ensemble des lieux loués et de leurs dépendances, et de comporter un préavis de deux mois au moins. En cas de vente, l'article 4 maintient le bail aux mêmes conditions, et le locataire doit être informé du transfert."
        }
      ],
      "disclaimer": "Résumé d'information générale sur un texte de loi, pas un conseil juridique. Le texte publié au Bulletin officiel fait foi.",
      "sourcesTitle": "Sources",
      "sources": [
        {
          "label": "Loi 67.12 — texte intégral (traduction non officielle, PDF)",
          "href": "https://aute.gov.ma/s/a/library/2023-11-01/b941f00c-28f5-4a1c-8a0c-dcba0d7d0987.pdf"
        },
        {
          "label": "Loi 67.12 — texte officiel arabe, Bulletin officiel n° 6208 du 28 novembre 2013 (version consolidée au 21 février 2019)",
          "href": "https://adala.justice.gov.ma/api/uploads/2024/06/21/%D8%A7%D9%84%D9%85%D8%AD%D9%84%D8%A7%D8%AA%20%20%D8%A7%D9%84%D9%85%D9%87%D9%86%D9%8A%20(1)-1718975154075.pdf"
        }
      ],
      "ctaTitle": "Vous cherchez une location longue durée ?",
      "ctaBody": "Une seule demande : type de location, ville, date de début, durée et budget. Elle arrive à ALTUSplace, qui cherche des offres auprès des agences.",
      "ctaLabel": "Envoyer une demande",
      "termsLabel": "Guide des conditions",
      "backLabel": "Retour au blog",
      "publishedLabel": "Publié le"
    },
    "en": {
      "title": "Long-term rental in Morocco: what law 67.12 says",
      "description": "Law 67.12 on housing leases: the written contract and what it must contain, the deposit capped at two months' rent and returned within one month, the inventory, and the two-month notice.",
      "kicker": "Long-term rental guide",
      "heading": "Long-term rental: what law 67.12 says",
      "intro": "If you rent a house or a flat for a month or more, law 67.12 governs the relationship between landlord and tenant. This page sums up what matters before you sign, from the text itself.",
      "blocks": [
        {
          "heading": "Does law 67.12 cover your rental?",
          "body": "Article 1 sets the scope: the law applies to leases of premises for housing or professional use, furnished or unfurnished, whose duration exceeds thirty days. A rental of a month or more is covered; a two-night stay is not."
        },
        {
          "heading": "The contract has to be written and dated",
          "body": "Article 3 requires a written deed with a certain date, stating in particular:",
          "items": [
            "The full name, address and identity document of the landlord and the tenant, plus the agent's details where there is one.",
            "The company name and registered office where either party is a company.",
            "A description of the premises and their dependencies, what they are used for, and the equipment for the tenant's use.",
            "The rent and when it falls due, the charges the tenant bears, and how rent and charges are paid.",
            "Each party's specific obligations."
          ]
        },
        {
          "heading": "The deposit: two months at most, back within one month",
          "body": "Article 20 lets the landlord ask for a deposit, with a cap: it cannot exceed two months' rent. It is returned within one month of the keys being handed back, less any sums still owed and properly established. The parties can agree to apply it to the last months' rent."
        },
        {
          "heading": "The inventory: written and detailed",
          "body": "Article 7 requires an inventory at handover and at return, attached to the contract. Article 8 adds: written, with a certain date, and a detailed, precise description, avoiding formulas like \"in excellent condition\" or \"average condition\". Without an inventory, a tenant who signs the contract is taken to have received the premises in good working order."
        },
        {
          "heading": "Notice, and selling the property",
          "body": "Article 46 requires the landlord's notice to state the reasons, to cover all the rented premises and their dependencies, and to give at least two months. If the property is sold, article 4 keeps the lease in force on the same terms, and the tenant has to be told about the transfer."
        }
      ],
      "disclaimer": "A summary of general information about a legal text, not legal advice. The text published in the Official Bulletin governs.",
      "sourcesTitle": "Sources",
      "sources": [
        {
          "label": "Law 67.12 — full text (unofficial translation, PDF)",
          "href": "https://aute.gov.ma/s/a/library/2023-11-01/b941f00c-28f5-4a1c-8a0c-dcba0d7d0987.pdf"
        },
        {
          "label": "Law 67.12 — official Arabic text, Official Bulletin no. 6208 of 28 November 2013 (consolidated 21 February 2019)",
          "href": "https://adala.justice.gov.ma/api/uploads/2024/06/21/%D8%A7%D9%84%D9%85%D8%AD%D9%84%D8%A7%D8%AA%20%20%D8%A7%D9%84%D9%85%D9%87%D9%86%D9%8A%20(1)-1718975154075.pdf"
        }
      ],
      "ctaTitle": "Looking for a long-term rental?",
      "ctaBody": "One request: what you want to rent, the city, the start date, the duration and your budget. It reaches ALTUSplace, which looks for offers from agencies.",
      "ctaLabel": "Send a request",
      "termsLabel": "Terms guide",
      "backLabel": "Back to the blog",
      "publishedLabel": "Published"
    }
  },
  "location-voiture-sans-caution": {
    "ar": {
    "title": "كراء سيارة بلا ضمانة فالمغرب: كيفاش كتخدم الضمانة وشنو تسول",
    "description": "الضمانة فكراء السيارة بالمغرب: شنو كيتم حبسه، امتى كتقدر الوكالة تنقصو ولا تسقطو، وشنو خاص يكون مكتوب فالعقد قبل ما تسيني.",
    "kicker": "دليل الضمانة",
    "heading": "كراء سيارة بلا ضمانة: كيفاش كتخدم الضمانة وشنو تسول",
    "intro": "الضمانة هي الفلوس اللي كتحبسها الوكالة من أول نهار كتاخد فيه السيارة، وكترجع ليك من بعد ما ترجعها فالحالة اللي اتفقتم عليها. واش كتحبس كاش ولا كتحبس على الكارت، وواش كاين شي وكالة كتسقطها، هادشي كيتبدل من وكالة لوكالة وكيتبع التأمين اللي كتختار. هاد الصفحة كتفسر شنو كيتم حبسه، وامتى الوكالة كتقدر تنقص منو، وشنو خاص يكون مكتوب قبل ما تسيني.",
    "blocks": [
        {
            "heading": "الضمانة ماشي هي الفرانشيز",
            "body": "الضمانة مبلغ كيتحبس وكيرجع، ماشي أداء. الفرانشيز حاجة أخرى: هو أقصى مبلغ كيبقى عليك فحالة ضرر، حتى إلا كان التأمين شامل. سول الوكالة هاد السؤال بجوج أطراف: هاد المبلغ اللي غادي نخلي، واش ضمانة كترجع ليا، ولا فرانشيز كيتخصم منو؟ وواش غادي يتحبس كاش ولا على الكارت بلا ما يتخصم؟"
        },
        {
            "heading": "امتى كتقدر الوكالة تنقص الضمانة ولا تسقطها",
            "body": "ما كاين حتى نص كيلزم الوكالة تسقط الضمانة، وكاين وكالات كتطلبها فكل كراء. الوكالة كتقدر تنقص منها ولا تسقطها إلى كان الخطر مغطي بطريقة أخرى: ملي كتشري رفع الفرانشيز، ولا ملي الكراء كيتخلص على حساب شركة، ولا ملي كيتحبس المبلغ على كارت بدل الكاش. القرار ديال الوكالة وحدها، وهاد الصفحة ما كتقولش بلي شي وكالة فـ ALTUSplace كتسلم سيارة بلا ضمانة."
        },
        {
            "heading": "شنو خاص يكون مكتوب قبل ما تسيني",
            "body": "قبل ما تسيني، تأكد بلي هادشي مكتوب فالعقد ولا فورقة الوكالة. القانون 31.08 كيلزم المورد يعلمك بتعريفات الخدمة وشروطها، ومنها مدة الضمان وشروطو (المادة 3)، وكيعطيك نسخة من العقد إلى كان مكتوب (المادة 8):",
            "items": [
                "المبلغ بالدرهم، وواش كاش ولا حبس على الكارت.",
                "امتى كيترجع ليك المبلغ، وشنو كيتخصم منو.",
                "تقرير حالة السيارة عند الاستلام وعند الإرجاع.",
                "نسخة من العقد كتبقى عندك أنت."
            ]
        },
        {
            "heading": "أربع أسئلة قبل ما تصيفط الطلب",
            "body": "الأسئلة هادي كتوضح ليك الصورة كاملة قبل الحجز:",
            "items": [
                "واش المبلغ اللي غادي نخلي ضمانة كترجع، ولا فرانشيز كيتخصم منو؟",
                "واش كيتحبس كاش ولا على الكارت بلا ما يتخصم؟",
                "امتى كيرجع، وواش الوكالة كتحبس شي مدة من بعد الإرجاع؟",
                "شنو كيغطي التأمين، وشنو كيبقى عليا إلا وقع ضرر؟"
            ]
        },
        {
            "heading": "من بعد ما ترجع السيارة",
            "body": "الضمانة كترجع من بعد ما كتشوف الوكالة السيارة. إلا كان شي ضرر، ولا نقص فالوقود، ولا كيلومترات زايدة على اللي مكتوب، الوكالة كتقدر تخصم، ولكن خاصها تبرر الخصم بالعقد وبتقرير الإرجاع. إلا ما فهمتيش شي خصم، طلب التفاصيل مكتوبة قبل ما تمشي."
        }
    ],
    "disclaimer": "هادشي معلومات عامة على كيفاش كتخدم الضمانة، ماشي استشارة قانونية، وماشي ضمانة بلي شي وكالة كتسلم سيارة بلا ضمانة: القرار ديال الوكالة. النص الرسمي للقانون 31.08 هو المرجع.",
    "sourcesTitle": "المصادر",
    "sources": [
        {
            "label": "القانون 31.08 لحماية المستهلك — النص الكامل (صيغة محينة، 22 ماي 2025)",
            "href": "https://documentationjuridiquemarocaine.gov.ma/telecharger-gratuitement/48"
        },
        {
            "label": "القانون 31.08 — النص الفرنسي (PDF)",
            "href": "https://www.dgssi.gov.ma/sites/default/files/legislative/brochure/2024-07/law%2031-08%20in%20french.pdf"
        }
    ],
    "ctaTitle": "شوف السيارات المتاحة",
    "ctaBody": "كل صفحة سيارة كتبين شروط الوكالة قبل الحجز: الضمان، الفرانشيز، الكيلومترات، الوقود، السن والإلغاء. سول الوكالة على الضمانة قبل ما تأكد.",
    "ctaLabel": "شوف السيارات",
    "termsLabel": "دليل شروط الكراء",
    "backLabel": "رجع للمدونة",
    "publishedLabel": "نشر فـ"
},
    "fr": {
    "title": "Location de voiture sans caution au Maroc : comment ça marche",
    "description": "La caution dans la location de voiture au Maroc : ce qui est immobilisé, quand une agence la réduit ou la lève, et ce qui doit figurer au contrat avant de signer.",
    "kicker": "Guide de la caution",
    "heading": "Location de voiture sans caution : comment ça marche et quoi demander",
    "intro": "La caution est la somme que l'agence immobilise le jour où vous prenez la voiture, et qu'elle vous rend quand vous la rapportez dans l'état convenu. Qu'elle soit demandée en espèces ou bloquée sur une carte, et qu'une agence accepte ou non de la lever, dépend de l'agence et de l'assurance que vous choisissez. Cette page explique ce qui est immobilisé, dans quels cas une agence accepte de le réduire, et ce qui doit être écrit avant de signer.",
    "blocks": [
        {
            "heading": "La caution n'est pas la franchise",
            "body": "La caution est une somme immobilisée puis rendue : ce n'est pas un paiement. La franchise est autre chose, c'est le montant maximal qui reste à votre charge en cas de dommage, même avec une assurance tous risques. Posez la question à l'agence en deux parties : la somme que je laisse, est-ce une caution qui me revient, ou une franchise qui sera retenue ? Et sera-t-elle prise en espèces ou bloquée sur la carte sans être débitée ?"
        },
        {
            "heading": "Quand une agence réduit la caution ou la lève",
            "body": "Aucun texte n'oblige une agence à renoncer à la caution, et certaines la demandent à chaque location. Une agence peut la réduire ou la lever quand le risque est couvert autrement : lorsqu'elle vend un rachat de franchise, lorsque la location passe par un compte d'entreprise, ou lorsqu'un blocage sur carte remplace les espèces. C'est l'agence qui décide seule. Cette page ne dit pas qu'une agence présente sur ALTUSplace laisse partir une voiture sans caution."
        },
        {
            "heading": "Ce qui doit être écrit avant de signer",
            "body": "Avant de signer, vérifiez que ces quatre points figurent au contrat ou sur le document de l'agence. La loi 31-08 oblige le fournisseur à vous informer des tarifs et des conditions du service, y compris la durée de la garantie et ses conditions (article 3), et à vous remettre un exemplaire du contrat lorsqu'il est écrit (article 8) :",
            "items": [
                "Le montant en dirhams, et s'il est pris en espèces ou bloqué sur la carte.",
                "La date à laquelle il est rendu, et ce qui peut être retenu dessus.",
                "L'état de la voiture au départ et au retour.",
                "Un exemplaire du contrat qui reste entre vos mains."
            ]
        },
        {
            "heading": "Quatre questions avant d'envoyer la demande",
            "body": "Ces questions donnent la vue complète avant de réserver :",
            "items": [
                "La somme que je laisse, c'est une caution qui revient ou une franchise qui sera retenue ?",
                "Est-elle prise en espèces ou bloquée sur la carte sans être débitée ?",
                "Quand est-elle rendue, et l'agence garde-t-elle un délai après la restitution ?",
                "Que couvre l'assurance, et que reste-t-il à ma charge en cas de dommage ?"
            ]
        },
        {
            "heading": "Après la restitution de la voiture",
            "body": "La caution revient une fois que l'agence a vu la voiture. S'il y a un dommage, un manque de carburant ou des kilomètres au-delà de ce qui est écrit, l'agence peut retenir une somme, mais elle doit justifier cette retenue par le contrat et par l'état des lieux de retour. Si une retenue n'est pas claire, demandez-en le détail par écrit avant de partir."
        }
    ],
    "disclaimer": "Une explication du fonctionnement de la caution, pas un conseil juridique, et pas la promesse qu'une agence laisse partir une voiture sans caution : c'est l'agence qui décide. Le texte officiel de la loi 31-08 fait foi.",
    "sourcesTitle": "Sources",
    "sources": [
        {
            "label": "Loi 31-08 sur la protection du consommateur — texte consolidé (22 mai 2025)",
            "href": "https://documentationjuridiquemarocaine.gov.ma/telecharger-gratuitement/48"
        },
        {
            "label": "Loi 31-08 — texte français (PDF)",
            "href": "https://www.dgssi.gov.ma/sites/default/files/legislative/brochure/2024-07/law%2031-08%20in%20french.pdf"
        }
    ],
    "ctaTitle": "Voir les voitures disponibles",
    "ctaBody": "Chaque page de voiture indique les conditions de l'agence avant la réservation : dépôt, franchise, kilométrage, carburant, âge et annulation. Demandez le montant de la caution à l'agence avant de confirmer.",
    "ctaLabel": "Voir les voitures",
    "termsLabel": "Guide des conditions",
    "backLabel": "Retour au blog",
    "publishedLabel": "Publié le"
},
    "en": {
    "title": "Renting a car in Morocco without a deposit: how it works",
    "description": "The security deposit in Moroccan car rental: what gets held, when an agency lowers or waives it, and what has to be in the contract before you sign.",
    "kicker": "Deposit guide",
    "heading": "Renting a car without a deposit: how it works and what to ask",
    "intro": "The deposit is the sum an agency holds from the day you take the car, and returns when you bring it back in the agreed condition. Whether it is taken in cash or blocked on a card, and whether an agency will agree to drop it, depends on the agency and on the insurance you choose. This page explains what is being held, when an agency will reduce it, and what has to be written before you sign.",
    "blocks": [
        {
            "heading": "The deposit is not the excess",
            "body": "A deposit is money held and then returned; it is not a payment. The excess is a different thing: the maximum that stays your responsibility after damage, even with comprehensive cover. Ask the agency in two parts: the sum I leave behind, is it a deposit that comes back to me, or an excess that will be deducted? And will it be taken in cash, or blocked on the card without being charged?"
        },
        {
            "heading": "When an agency reduces or waives the deposit",
            "body": "No rule obliges an agency to give up the deposit, and some ask for it on every rental. An agency may reduce or waive it when the risk is covered another way: when it sells excess buy-back, when the rental is billed to a company account, or when a card hold replaces cash. The agency decides on its own. This page does not say that any agency on ALTUSplace lets a car leave without a deposit."
        },
        {
            "heading": "What has to be written before you sign",
            "body": "Before you sign, check that these four points are in the contract or on the agency's form. Law 31-08 requires the supplier to inform you of the tariffs and conditions of the service, including the duration of the guarantee and its terms (article 3), and to give you a copy of the contract where it is in writing (article 8):",
            "items": [
                "The amount in dirhams, and whether it is taken in cash or held on the card.",
                "When it is returned, and what can be deducted from it.",
                "The condition of the car at pickup and at return.",
                "A copy of the contract that stays with you."
            ]
        },
        {
            "heading": "Four questions before you send the request",
            "body": "These questions give you the full picture before you book:",
            "items": [
                "Is the sum I leave a deposit that comes back, or an excess that will be deducted?",
                "Is it taken in cash, or held on the card without being charged?",
                "When is it returned, and does the agency keep a period after the car comes back?",
                "What does the insurance cover, and what stays with me after damage?"
            ]
        },
        {
            "heading": "After the car comes back",
            "body": "The deposit is returned once the agency has seen the car. If there is damage, a fuel shortfall or mileage beyond what is written, the agency may keep part of it, but it has to justify that by the contract and by the return inspection. If a deduction is not clear, ask for the breakdown in writing before you leave."
        }
    ],
    "disclaimer": "An explanation of how the deposit works, not legal advice, and not a promise that an agency lets a car go without one: the agency decides. The official text of law 31-08 governs.",
    "sourcesTitle": "Sources",
    "sources": [
        {
            "label": "Law 31-08 on consumer protection — consolidated text (22 May 2025)",
            "href": "https://documentationjuridiquemarocaine.gov.ma/telecharger-gratuitement/48"
        },
        {
            "label": "Law 31-08 — French text (PDF)",
            "href": "https://www.dgssi.gov.ma/sites/default/files/legislative/brochure/2024-07/law%2031-08%20in%20french.pdf"
        }
    ],
    "ctaTitle": "See the available cars",
    "ctaBody": "Every car page states the agency's terms before the booking: deposit, excess, mileage, fuel, age and cancellation. Ask the agency for the deposit amount before you confirm.",
    "ctaLabel": "See the cars",
    "termsLabel": "Terms guide",
    "backLabel": "Back to the blog",
    "publishedLabel": "Published"
    }
  },
  "location-voiture-sans-carte-credit": {
    "ar": {
    "title": "كراء سيارة بلا كارت ديال الكريدي فالمغرب: كيفاش تخلص",
    "description": "واش كتقدر تخلص الكراء بكارت ديال الديبي، وشنو معنى حبس المبلغ على الكارت، وشنو خاص يكون مكتوب قبل ما تسيني: شرح بلا وعود وبلا أثمنة.",
    "kicker": "دليل الأداء",
    "heading": "كراء سيارة بلا كارت ديال الكريدي: كيفاش تخلص",
    "intro": "سؤال كيتسولو بزاف: بغيت نكري سيارة وعندي غير كارت ديال الديبي. الجواب كيتفرع لجوج حوايج خاصك تفرق بيناتهم: الأداء ديال الكراء، والضمانة اللي كتحبسها الوكالة. هاد الصفحة كتشرح الفرق، وشنو معنى حبس المبلغ على الكارت، وشنو تسول عليه قبل ما تحجز.",
    "blocks": [
        {
            "heading": "الأداء والضمانة ماشي حاجة وحدة",
            "body": "الأداء هو الفلوس اللي كتخلص بها الكراء. الضمانة هي مبلغ كيتحبس وكيرجع ليك من بعد ما ترجع السيارة. الكارت اللي كتخلص بيه ماشي بالضرورة هو الكارت اللي كتقدر الوكالة تحبس عليه الضمانة، وهاد الفرق هو اللي كيخلق المشكل فالتسليم."
        },
        {
            "heading": "شنو معنى حبس المبلغ على الكارت",
            "body": "حبس المبلغ ماشي أداء: البنك كيحبس مبلغ مؤقت باش يضمن الوكالة، وما كيتخصمش من الحساب إلا وقع شي حاجة. ماشي كل كارت كيقبل هاد العملية، وماشي كل وكالة كتخدم بيها. الوكالة هي اللي كتقرر واش كتقبل كارت ديال الكريدي ولا كارت ديال الديبي ولا كتطلب كاش."
        },
        {
            "heading": "إلا كان عندك غير كارت ديال الديبي",
            "body": "ما تفترضش بلي غادي تمشي. سول الوكالة قبل ما تحجز، وخليها تكتب الجواب:",
            "items": [
                "واش كتقبلو كارت ديال الديبي للضمانة، ولا خاص كارت ديال الكريدي؟",
                "واش الضمانة كتحبس على الكارت، ولا كتخلص كاش فالمكتب؟",
                "إلا ما نجحش الحبس على الكارت، شنو كيوقع؟",
                "واش خاصني نخلص الكراء بنفس الكارت اللي غادي نحبس عليه؟"
            ]
        },
        {
            "heading": "شنو خاص يكون مكتوب قبل ما تسيني",
            "body": "المبلغ، وواش كاش ولا حبس على الكارت، وامتى كيترجع، ونسخة من العقد كتبقى عندك. القانون 31.08 كيلزم المورد يعلمك بتعريفات الخدمة وشروطها (المادة 3)، وكيعطيك نسخة من العقد إلى كان مكتوب (المادة 8).",
            "related": {
                "label": "كيفاش كتخدم الضمانة بالضبط",
                "href": "/blog/location-voiture-sans-caution"
            }
        },
        {
            "heading": "قبل ما تصيفط الطلب",
            "body": "إلا كانت الضمانة هي اللي كتحبسك، سول على الطريقة قبل ما تحجز: الكارت اللي عندك، والطريقة اللي كتقبلها الوكالة، وامتى كيرجع ليك المبلغ. الوكالة هي اللي كتقرر، وهاد الصفحة ما كتقولش بلي شي وكالة كتقبل الديبي ولا كتسقط الضمانة."
        }
    ],
    "disclaimer": "هادشي معلومات عامة على كيفاش كيتخلص الكراء وكيفاش كتتحبس الضمانة، ماشي استشارة قانونية، وماشي وعد بلي شي وكالة كتقبل كارت ديال الديبي. القرار ديال الوكالة، والنص الرسمي للقانون 31.08 هو المرجع.",
    "sourcesTitle": "المصادر",
    "sources": [
        {
          "label": "القانون 31.08 — النص الكامل، بوابة وزارة العدل",
          "href": "https://adala.justice.gov.ma/api/uploads/2024/03/01/protection%20de%20consommateur-1709283839988.pdf"
        },
        {
            "label": "القانون 31.08 لحماية المستهلك — النص الكامل (صيغة محينة، 22 ماي 2025)",
            "href": "https://documentationjuridiquemarocaine.gov.ma/telecharger-gratuitement/48"
        },
        {
            "label": "القانون 31.08 — النص الفرنسي (PDF)",
            "href": "https://www.dgssi.gov.ma/sites/default/files/legislative/brochure/2024-07/law%2031-08%20in%20french.pdf"
        }
    ],
    "ctaTitle": "شوف السيارات المتاحة",
    "ctaBody": "كل صفحة سيارة كتبين شروط الوكالة قبل الحجز. سول على طريقة الأداء والضمانة قبل ما تأكد.",
    "ctaLabel": "شوف السيارات",
    "termsLabel": "دليل شروط الكراء",
    "backLabel": "رجع للمدونة",
    "publishedLabel": "نشر فـ"
},
    "fr": {
    "title": "Location de voiture sans carte de crédit au Maroc : comment payer",
    "description": "Payer une location avec une carte de débit, comprendre le blocage d'une caution, et ce qui doit être écrit avant de signer : une explication sans promesse et sans prix.",
    "kicker": "Guide du paiement",
    "heading": "Location de voiture sans carte de crédit : comment payer",
    "intro": "C'est une question fréquente : je veux louer une voiture et je n'ai qu'une carte de débit. La réponse se sépare en deux choses qu'il faut distinguer : payer la location, et laisser une caution. Cette page explique la différence, ce qu'est un blocage sur carte, et ce qu'il faut demander avant de réserver.",
    "blocks": [
        {
            "heading": "Payer et laisser une caution : deux choses différentes",
            "body": "Payer, c'est régler la location. La caution, c'est une somme immobilisée puis rendue quand la voiture revient dans l'état convenu. La carte qui sert à payer n'est pas forcément celle sur laquelle l'agence peut bloquer la caution, et c'est là que le problème arrive, à la remise des clés."
        },
        {
            "heading": "Ce qu'est un blocage sur carte",
            "body": "Un blocage n'est pas un paiement : la banque réserve une somme pour couvrir l'agence, et rien n'est débité si tout se passe bien. Toutes les cartes ne permettent pas cette opération, et toutes les agences ne la proposent pas. C'est l'agence qui décide si elle accepte une carte de crédit, une carte de débit, ou demande des espèces."
        },
        {
            "heading": "Si vous n'avez qu'une carte de débit",
            "body": "Ne partez pas du principe que cela passera. Demandez à l'agence avant de réserver, et faites écrire la réponse :",
            "items": [
                "Acceptez-vous une carte de débit pour la caution, ou faut-il une carte de crédit ?",
                "La caution est-elle bloquée sur la carte, ou réglée en espèces au comptoir ?",
                "Si le blocage échoue, que se passe-t-il ?",
                "Faut-il payer la location avec la même carte que celle du blocage ?"
            ]
        },
        {
            "heading": "Ce qui doit être écrit avant de signer",
            "body": "Le montant, la forme retenue (espèces ou blocage sur carte), la date de restitution, et un exemplaire du contrat qui reste entre vos mains. La loi 31-08 oblige le fournisseur à vous informer des tarifs et des conditions du service (article 3) et à vous remettre un exemplaire du contrat lorsqu'il est écrit (article 8).",
            "related": {
                "label": "Comment fonctionne la caution",
                "href": "/blog/location-voiture-sans-caution"
            }
        },
        {
            "heading": "Avant d'envoyer la demande",
            "body": "Si c'est la caution qui vous bloque, demandez la méthode avant de réserver : la carte que vous avez, la forme que l'agence accepte, et quand la somme revient. C'est l'agence qui décide, et cette page ne dit pas qu'une agence accepte une carte de débit ou renonce à la caution."
        }
    ],
    "disclaimer": "Informations générales sur le paiement d'une location et le blocage d'une caution, pas un conseil juridique, et pas la promesse qu'une agence accepte une carte de débit. C'est l'agence qui décide ; le texte officiel de la loi 31-08 fait foi.",
    "sourcesTitle": "Sources",
    "sources": [
        {
          "label": "Loi 31-08 — texte intégral, portail du ministère de la Justice",
          "href": "https://adala.justice.gov.ma/api/uploads/2024/03/01/protection%20de%20consommateur-1709283839988.pdf"
        },
        {
            "label": "Loi 31-08 sur la protection du consommateur — texte consolidé (22 mai 2025)",
            "href": "https://documentationjuridiquemarocaine.gov.ma/telecharger-gratuitement/48"
        },
        {
            "label": "Loi 31-08 — texte français (PDF)",
            "href": "https://www.dgssi.gov.ma/sites/default/files/legislative/brochure/2024-07/law%2031-08%20in%20french.pdf"
        }
    ],
    "ctaTitle": "Voir les voitures disponibles",
    "ctaBody": "Chaque page de voiture indique les conditions de l'agence avant la réservation. Demandez la méthode de paiement et de caution avant de confirmer.",
    "ctaLabel": "Voir les voitures",
    "termsLabel": "Guide des conditions",
    "backLabel": "Retour au blog",
    "publishedLabel": "Publié le"
},
    "en": {
    "title": "Renting a car in Morocco without a credit card: how to pay",
    "description": "Paying for a rental with a debit card, what a card hold actually is, and what has to be written before you sign: an explanation with no promises and no prices.",
    "kicker": "Payment guide",
    "heading": "Renting a car without a credit card: how to pay",
    "intro": "It is a common question: I want to rent a car and I only have a debit card. The answer splits into two things worth separating: paying for the rental, and leaving a deposit. This page explains the difference, what a card hold is, and what to ask before you book.",
    "blocks": [
        {
            "heading": "Paying and leaving a deposit are two different things",
            "body": "Paying is settling the rental. The deposit is a sum held and then returned when the car comes back in the agreed condition. The card you pay with is not necessarily the card an agency can hold a deposit on, and that is where the problem shows up, at the handover."
        },
        {
            "heading": "What a card hold is",
            "body": "A hold is not a payment: the bank reserves a sum to cover the agency, and nothing is taken if everything goes well. Not every card supports that operation, and not every agency offers it. The agency decides whether it accepts a credit card, a debit card, or asks for cash."
        },
        {
            "heading": "If you only have a debit card",
            "body": "Do not assume it will go through. Ask the agency before you book, and have the answer written down:",
            "items": [
                "Do you accept a debit card for the deposit, or is a credit card required?",
                "Is the deposit held on the card, or paid in cash at the counter?",
                "If the hold fails, what happens?",
                "Does the rental have to be paid with the same card as the hold?"
            ]
        },
        {
            "heading": "What has to be written before you sign",
            "body": "The amount, the form it takes (cash or a card hold), the date it is returned, and a copy of the contract that stays with you. Law 31-08 requires the supplier to inform you of the tariffs and conditions of the service (article 3) and to give you a copy of the contract where it is written (article 8).",
            "related": {
                "label": "How the deposit actually works",
                "href": "/blog/location-voiture-sans-caution"
            }
        },
        {
            "heading": "Before you send the request",
            "body": "If the deposit is what is stopping you, ask the method before you book: the card you hold, the form the agency accepts, and when the sum comes back. The agency decides, and this page does not say that an agency accepts a debit card or gives up the deposit."
        }
    ],
    "disclaimer": "General information about paying for a rental and about card holds, not legal advice, and not a promise that an agency accepts a debit card. The agency decides; the official text of law 31-08 governs.",
    "sourcesTitle": "Sources",
    "sources": [
        {
          "label": "Law 31-08 — full text, Ministry of Justice portal",
          "href": "https://adala.justice.gov.ma/api/uploads/2024/03/01/protection%20de%20consommateur-1709283839988.pdf"
        },
        {
            "label": "Law 31-08 on consumer protection — consolidated text (22 May 2025)",
            "href": "https://documentationjuridiquemarocaine.gov.ma/telecharger-gratuitement/48"
        },
        {
            "label": "Law 31-08 — French text (PDF)",
            "href": "https://www.dgssi.gov.ma/sites/default/files/legislative/brochure/2024-07/law%2031-08%20in%20french.pdf"
        }
    ],
    "ctaTitle": "See the available cars",
    "ctaBody": "Every car page states the agency's terms before the booking. Ask about the payment method and the deposit before you confirm.",
    "ctaLabel": "See the cars",
    "termsLabel": "Terms guide",
    "backLabel": "Back to the blog",
    "publishedLabel": "Published"
}
  }
} as unknown as Record<string, Record<BlogLanguage, unknown>>;

export function blogIndexCopyFor(language: BlogLanguage = "ar"): BlogIndexCopy {
  return COPY.index[language] as BlogIndexCopy;
}

export function blogPostCopyFor(slug: string, language: BlogLanguage = "ar"): BlogPostCopy | undefined {
  const page = COPY[slug];
  return page ? (page[language] as BlogPostCopy) : undefined;
}

/** The blocks a post renders, whichever name that post uses for them. */
export function blogBlocks(copy: BlogPostCopy): readonly BlogBlock[] {
  return copy.sections ?? copy.steps ?? copy.blocks ?? [];
}

/**
 * The URL each language of an article lives at.
 *
 * The blog kept its translations inside the app and nowhere else: every article
 * was one Arabic URL, `<html lang="ar">`, and the French and English copy was
 * reachable only through the language switch - so no French reader could ever
 * find it in a search result. One URL per language, the same shape the route
 * pages and `/long-term-rental` already use: Arabic at `/blog/<slug>`, French at
 * `/fr/blog/<slug>`, English at `/en/blog/<slug>`.
 */
export const BLOG_LOCALES = ["ar", "fr", "en"] as const;

export function blogPostPath(slug: string, language: BlogLanguage = "ar"): string {
  return language === "ar" ? `/blog/${slug}` : `/${language}/blog/${slug}`;
}

/** The blog index in one language: `/blog`, `/fr/blog`, `/en/blog`. */
export function blogIndexPath(language: BlogLanguage = "ar"): string {
  return language === "ar" ? "/blog" : `/${language}/blog`;
}

/**
 * An Arabic blog URL in another language.
 *
 * The article pages linked back to `/blog` and to their siblings by the Arabic
 * path from every language, so a French reader who followed a card left the
 * French article for the Arabic one. Measured 2026-12-24 (auditor item 33).
 */
export function localizedBlogPath(path: string, language: BlogLanguage = "ar"): string {
  return language === "ar" ? path : `/${language}${path}`;
}

/** The index's three URLs plus `x-default`, which is the Arabic page. */
export function blogIndexAlternates(): { hreflang: string; path: string }[] {
  return [
    ...BLOG_LOCALES.map((locale) => ({ hreflang: locale as string, path: blogIndexPath(locale) })),
    { hreflang: "x-default", path: blogIndexPath("ar") },
  ];
}

/** The three siblings plus `x-default`, which is the Arabic page. */
export function blogPostAlternates(slug: string): { hreflang: string; path: string }[] {
  return [
    ...BLOG_LOCALES.map((locale) => ({ hreflang: locale as string, path: blogPostPath(slug, locale) })),
    { hreflang: "x-default", path: blogPostPath(slug, "ar") },
  ];
}

/** The article and language a blog URL names, or null when it names another page. */
export function blogPostFromPath(pathname: string): { slug: string; language: BlogLanguage } | null {
  const path = (pathname || "/").split(/[?#]/)[0].replace(/\/+$/, "");
  const match = path.match(/^\/(?:(fr|en)\/)?blog\/([a-z0-9-]+)$/);
  if (!match) return null;
  const slug = match[2];
  if (!BLOG_POSTS.some((post) => post.slug === slug)) return null;
  return { slug, language: (match[1] as BlogLanguage | undefined) ?? "ar" };
}
