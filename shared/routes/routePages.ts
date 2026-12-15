/**
 * The route landing pages: `/route/<origin>-<destination>`.
 *
 * One page answers one query a person actually types: "renting a car from
 * Casablanca to Marrakech". The copy lives here, not in the page, because two
 * consumers need exactly the same strings: the client page (title, description,
 * intro, FAQ) and the prerenderer in `server/_core/prerender.ts`, which serves
 * the shell to crawlers. One source, so the rendered page and the served
 * metadata can never drift apart.
 *
 * Only routes whose ORIGIN city has cars are listed. A destination does not
 * need stock: the car is collected at the origin and driven to the destination.
 * A route whose origin has no cars is not built at all.
 *
 * Like `spaPaths.ts`, this module must stay free of imports and Node runtime
 * APIs: the client bundles it and the prerenderer imports it.
 */

export type RoutePage = {
  /** URL segment: /route/<slug> */
  slug: string;
  /** Pickup city, spelled exactly as the listings table stores it. */
  originCity: string;
  /** Origin city slug used by /city/<slug> and /search?city=<slug>. */
  originSlug: string;
  destinationCity: string;
  destinationLabelFr: string;
  distanceKm: number;
  /** Always approximate; the page prints it with «حوالي». */
  driveTimeAr: string;
  titleAr: string;
  descriptionAr: string;
  introAr: string;
  /** Optional road section; only where the copy adds something real. */
  roadAr?: string;
  faq: ReadonlyArray<{ q: string; a: string }>;
};

export const ROUTE_PAGES: readonly RoutePage[] = [
  {
    slug: "casablanca-marrakech",
    originCity: "الدار البيضاء",
    originSlug: "casablanca",
    destinationCity: "مراكش",
    destinationLabelFr: "Marrakech",
    distanceKm: 240,
    driveTimeAr: "ساعتين و45 دقيقة تقريبا",
    titleAr: "كراء سيارة من الدار البيضاء إلى مراكش | ALTUSplace",
    descriptionAr:
      "اختار سيارة من وكالات الدار البيضاء، شوف الثمن بالدرهم من الإعلانات المتوفرة، وديها معاك لمراكش. المسافة حوالي 240 كلم.",
    introAr:
      "باغي تمشي من كازا (Casablanca) لمراكش (Marrakech) بسيارة مكريّة؟ هنا كتلقى السيارات اللي كتكريها وكالات الدار البيضاء، وكل إعلان فيه الثمن ديالو بالدرهم لليوم. المسافة بين المدينتين حوالي 240 كلم على الطريق السيار، والطريق كياخد حوالي ساعتين و45 دقيقة. السيارات المتوفرة فكازا كتبان ليك تحت، والعدد كيتبدل مع الوقت.",
    roadAr:
      "الطريق من الدار البيضاء لمراكش كيدوز على الطريق السيار. نصيحة: خرج من كازا قبل 7:30 دالصباح، حيت الزحام كيبدا من بعد. كل وقفة كتزيد فالوقت الإجمالي، فحسبها فالتوقيت ديالك.",
    faq: [
      {
        q: "بشحال كنكري سيارة من كازا لمراكش؟",
        a: "الثمن كتبان ليك فكل إعلان بالدرهم لليوم، والعدد ديال السيارات كيتبدل. قارن بين الإعلانات اللي فوق وختار اللي مناسب ليك قبل ما تصيفط الطلب.",
      },
      {
        q: "شحال كتاخد الطريق من الدار البيضاء لمراكش؟",
        a: "حوالي ساعتين و45 دقيقة على الطريق السيار، والمسافة حوالي 240 كلم. الوقت كيتبدل حسب الزحام والوقفات اللي كتدير.",
      },
      {
        q: "واش نقدر نرجع السيارة فمراكش؟",
        a: "كيتفق عليه مع الوكالة فالطلب. إلا كانت الوكالة كتقبل الإرجاع فمدينة أخرى، يمكن تكون مصاريف. سولها قبل ما تأكد.",
      },
    ],
  },
  {
    slug: "casablanca-agadir",
    originCity: "الدار البيضاء",
    originSlug: "casablanca",
    destinationCity: "أكادير",
    destinationLabelFr: "Agadir",
    distanceKm: 470,
    driveTimeAr: "4 سوايع ونص تقريبا",
    titleAr: "كراء سيارة من الدار البيضاء إلى أكادير | ALTUSplace",
    descriptionAr:
      "سيارة من الدار البيضاء لأكادير: حوالي 470 كلم على الطريق السيار، والأثمنة من الإعلانات المتوفرة دابا.",
    introAr:
      "من الدار البيضاء لأكادير حوالي 470 كلم، وتقريبا 4 سوايع ونص فالطريق السيار. السيارة كتاخدها من وكالة فالدار البيضاء، والثمن كيبان ليك بالدرهم لكل نهار قبل ما تصيفط الطلب.",
    faq: [
      {
        q: "واش الطريق كاملة فالطريق السيار؟",
        a: "الجزء الكبير من الطريق سيار. المدة اللي كتبان هنا تقريبية وكتعتمد على الوقفات والزحمة.",
      },
      {
        q: "واش خاصني نرجع السيارة للدار البيضاء؟",
        a: "الإرجاع كيتفق عليه مع الوكالة فطلب الحجز، سواء فالدار البيضاء ولا فأكادير.",
      },
      {
        q: "الثمن كيفاش كيتحسب؟",
        a: "كل إعلان فيه الثمن بالدرهم لكل نهار. المجموع كيبان ليك فطلب الحجز حسب عدد الأيام.",
      },
    ],
  },
  {
    slug: "casablanca-tangier",
    originCity: "الدار البيضاء",
    originSlug: "casablanca",
    destinationCity: "طنجة",
    destinationLabelFr: "Tanger",
    distanceKm: 340,
    driveTimeAr: "3 سوايع ونص تقريبا",
    titleAr: "كراء سيارة من الدار البيضاء إلى طنجة | ALTUSplace",
    descriptionAr: "سيارة من الدار البيضاء لطنجة: حوالي 340 كلم، والأثمنة من الإعلانات المتوفرة دابا.",
    introAr:
      "الدار البيضاء لطنجة حوالي 340 كلم، وتقريبا 3 سوايع ونص فالطريق السيار. اختار السيارة من وكالات الدار البيضاء، وصيفط التواريخ، والوكالة كتجاوبك مباشرة.",
    faq: [
      {
        q: "شحال كتاخد الطريق من كازا لطنجة؟",
        a: "حوالي 340 كلم، وتقريبا 3 سوايع ونص، على حساب الوقفات.",
      },
      {
        q: "منين كناخد السيارة؟",
        a: "من الوكالة فالدار البيضاء. العنوان كيتفق عليه بعد قبول الطلب.",
      },
      {
        q: "واش كاين تأمين؟",
        a: "التأمين مسؤولية الوكالة اللي كتكري ليك، وكتشوف الشروط ديالها فالعقد قبل ما تسوق.",
      },
    ],
  },
  {
    slug: "marrakech-agadir",
    originCity: "مراكش",
    originSlug: "marrakech",
    destinationCity: "أكادير",
    destinationLabelFr: "Agadir",
    distanceKm: 250,
    driveTimeAr: "ساعتين و45 دقيقة تقريبا",
    titleAr: "كراء سيارة من مراكش إلى أكادير | ALTUSplace",
    descriptionAr:
      "من مراكش لأكادير: حوالي 250 كلم، سيارة من وكالات مراكش، والثمن بالدرهم من الإعلانات المتوفرة.",
    introAr:
      "من مراكش لأكادير حوالي 250 كلم، وتقريبا ساعتين و45 دقيقة. السيارة كتاخدها من وكالة فمراكش، والثمن كيبان ليك بالدرهم لكل نهار من الإعلانات المتوفرة دابا.",
    faq: [
      {
        q: "شحال بعيدة أكادير على مراكش؟",
        a: "حوالي 250 كلم، وتقريبا ساعتين و45 دقيقة.",
      },
      {
        q: "واش نقدر نرجع السيارة فأكادير؟",
        a: "كيتفق عليه مع الوكالة فطلب الحجز. بعض الوكالات كتسمح، وبعضهم لا، والمصاريف كتقولها الوكالة.",
      },
      {
        q: "شحال الثمن فالنهار؟",
        a: "الثمن كيبان فكل إعلان بالدرهم لكل نهار، وكيتبدل حسب السيارة والتواريخ.",
      },
    ],
  },
  {
    slug: "marrakech-essaouira",
    originCity: "مراكش",
    originSlug: "marrakech",
    destinationCity: "الصويرة",
    destinationLabelFr: "Essaouira",
    distanceKm: 180,
    driveTimeAr: "ساعتين ونص تقريبا",
    titleAr: "كراء سيارة من مراكش إلى الصويرة | ALTUSplace",
    descriptionAr: "من مراكش للصويرة: حوالي 180 كلم، سيارة من وكالات مراكش، والثمن بالدرهم من الإعلانات.",
    introAr:
      "مراكش للصويرة حوالي 180 كلم، وتقريبا ساعتين ونص. طريق قصير كيديروه بزاف الناس فنهار واحد. اختار السيارة من وكالات مراكش وصيفط التواريخ.",
    faq: [
      {
        q: "شحال كتاخد الطريق؟",
        a: "حوالي 180 كلم، وتقريبا ساعتين ونص.",
      },
      {
        q: "واش كافي نهار واحد؟",
        a: "بزاف الناس كيديروها فنهار واحد، ولكن الحجز كيكون بالتواريخ اللي كتختار.",
      },
      {
        q: "منين كناخد السيارة؟",
        a: "من وكالة فمراكش، والعنوان كيتفق عليه بعد قبول الطلب.",
      },
    ],
  },
];

/** Every route URL, in one place for the sitemap and the tests. */
export const ROUTE_PAGE_PATHS: readonly string[] = ROUTE_PAGES.map((page) => `/route/${page.slug}`);

export function routePageFromSlug(slug: string | null | undefined): RoutePage | null {
  if (!slug) return null;
  return ROUTE_PAGES.find((page) => page.slug === slug) ?? null;
}
