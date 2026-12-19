/**
 * The route landing pages: `/route/<origin>-<destination>` in Arabic and
 * `/<locale>/route/<origin>-<destination>` for fr and en.
 *
 * One page answers one query a person actually types: "renting a car from
 * Casablanca to Marrakech". The copy lives here, not in the page, because three
 * consumers need exactly the same strings: the client page (title, description,
 * intro, sections, FAQ), the prerenderer in `server/_core/prerender.ts`, which
 * serves the shell to crawlers, and the sitemap, which lists the three locale
 * URLs of each route with reciprocal hreflang. One source, so the rendered page,
 * the served metadata and the sitemap can never drift apart.
 *
 * The copy is the approved text for all three languages, verbatim. The distance
 * and drive time per language come from the same approved files, so a correction
 * is made in one place.
 *
 * Only routes whose ORIGIN city has cars are listed. A destination does not
 * need stock: the car is collected at the origin and driven to the destination.
 * A route whose origin has no cars is not built at all.
 *
 * Like `spaPaths.ts`, this module must stay free of imports and Node runtime
 * APIs: the client bundles it, the prerenderer imports it, and the sitemap
 * builders ship it to a serverless function.
 */

export type RouteLocale = "ar" | "fr" | "en";

/** Arabic is the site default and has no locale prefix. */
export const ROUTE_LOCALES: readonly RouteLocale[] = ["ar", "fr", "en"];

export type RouteFaqEntry = { q: string; a: string };

/** The approved copy of one route in one language. */
export type RouteCopy = {
  h1: string;
  title: string;
  description: string;
  intro: string;
  availableHeading: string;
  availableBody: string;
  howHeading: string;
  howSteps: readonly string[];
  returnHeading: string;
  returnBody: string;
  roadHeading: string;
  roadBody: string;
  faqHeading: string;
  faq: readonly RouteFaqEntry[];
  conditionsHeading: string;
  /** The full sentence; it ends with `conditionsPath`. */
  conditionsText: string;
  conditionsPath: string;
};

export type RoutePage = {
  /** URL segment: /route/<slug> */
  slug: string;
  /** Pickup city in Arabic, spelled exactly as the listings table stores it. */
  originCity: string;
  /** Origin city slug used by /city/<slug> and /search?city=<slug>. */
  originSlug: string;
  /** Straight-line-ish road distance, one number for every language. */
  distanceKm: number;
  /** City names as each language writes them. */
  labels: Record<RouteLocale, { origin: string; destination: string }>;
  /** e.g. «حوالي 240 كلم» / «environ 240 km» / «about 240 km». */
  distanceLabel: Record<RouteLocale, string>;
  /** e.g. «حوالي ساعتين و45 دقيقة» / «environ 2 h 45». */
  driveTimeLabel: Record<RouteLocale, string>;
  copy: Record<RouteLocale, RouteCopy>;
};

export const ROUTE_PAGES: readonly RoutePage[] = [
  {
    slug: "casablanca-marrakech",
    originCity: "الدار البيضاء",
    originSlug: "casablanca",
    distanceKm: 240,
    labels: {
      ar: { origin: "الدار البيضاء", destination: "مراكش" },
      fr: { origin: "Casablanca", destination: "Marrakech" },
      en: { origin: "Casablanca", destination: "Marrakech" },
    },
    distanceLabel: {
      ar: "حوالي 240 كلم",
      fr: "environ 240 km",
      en: "about 240 km",
    },
    driveTimeLabel: {
      ar: "حوالي ساعتين و45 دقيقة",
      fr: "environ 2 h 45",
      en: "about 2 h 45",
    },
    copy: {
      ar: {
        h1: "كراء سيارة من الدار البيضاء إلى مراكش",
        title: "كراء سيارة من الدار البيضاء إلى مراكش | ALTUSplace",
        description: "اختار سيارة من وكالات الدار البيضاء، شوف الثمن بالدرهم من الإعلانات المتوفرة، وديها معاك لمراكش. المسافة حوالي 240 كلم.",
        intro: "باغي تمشي من كازا (Casablanca) لمراكش (Marrakech) بسيارة مكريّة؟ هنا كتلقى السيارات اللي كتكريها وكالات الدار البيضاء، وكل إعلان فيه الثمن ديالو بالدرهم لليوم. المسافة بين المدينتين حوالي 240 كلم على الطريق السيار، والطريق كياخد حوالي ساعتين و45 دقيقة. السيارات المتوفرة فكازا كتبان ليك تحت، والعدد كيتبدل مع الوقت.",
        availableHeading: "السيارات المتوفرة فالدار البيضاء",
        availableBody: "السيارات اللي كتشوف تحت هي اللي كتكريها وكالات فالدار البيضاء، وكل واحدة فيها الثمن بالدرهم لليوم. كل وكالة جديدة كتزيد عروضها.",
        howHeading: "كيفاش كتخدم الطلب",
        howSteps: [
          "ختار السيارة اللي بغيت من الإعلانات.",
          "صيفط التواريخ ديال الكراء.",
          "الوكالة كتجاوب عليك وكتأكد ليك واش السيارة متوفرة.",
          "كتفق معاها على مدينة الإرجاع وأي مصاريف ديال التوصيل.",
        ],
        returnHeading: "الإرجاع فمدينة أخرى",
        returnBody: "واش غادي ترجع السيارة فمراكش ولا فكازا؟ مدينة الإرجاع كتفق عليها مع الوكالة فالطلب. سول الوكالة على مصاريف الإرجاع فمدينة أخرى قبل ما تأكد، حيت كل وكالة عندها الشروط ديالها. إلا كان الإرجاع فمراكش مهم ليك، كتبو فالطلب باش تجاوبك عليه من الأول.",
        roadHeading: "الطريق",
        roadBody: "الطريق من الدار البيضاء لمراكش كيدوز على الطريق السيار. نصيحة: خرج من كازا قبل 7:30 دالصباح، حيت الزحام كيبدا من بعد. كل وقفة كتزيد فالوقت الإجمالي، فحسبها فالتوقيت ديالك.",
        faqHeading: "الأسئلة الشائعة",
        faq: [
          { q: "بشحال كنكري سيارة من كازا لمراكش؟", a: "الثمن كتبان ليك فكل إعلان بالدرهم لليوم. قارن بين الإعلانات اللي فوق وختار اللي مناسب ليك قبل ما تصيفط الطلب." },
          { q: "شحال كتاخد الطريق من الدار البيضاء لمراكش؟", a: "حوالي ساعتين و45 دقيقة على الطريق السيار، والمسافة حوالي 240 كلم. الوقت كيتبدل حسب الزحام والوقفات اللي كتدير." },
          { q: "واش نقدر نرجع السيارة فمراكش؟", a: "كيتفق عليه مع الوكالة فالطلب. إلا كانت الوكالة كتقبل الإرجاع فمدينة أخرى، يمكن تكون مصاريف. سولها قبل ما تأكد." },
        ],
        conditionsHeading: "سطر الشروط",
        conditionsText: "الضمانة والوثائق والتفاصيل كاملة فصفحة شروط الكراء: /blog/conditions-location-voiture-maroc",
        conditionsPath: "/blog/conditions-location-voiture-maroc",
      },
      fr: {
        h1: "Location de voiture de Casablanca à Marrakech",
        title: "Location de voiture de Casablanca à Marrakech | ALTUSplace",
        description: "Louez une voiture auprès des agences de Casablanca, comparez les prix en dirhams affichés dans les annonces et prenez la route pour Marrakech. Environ 240 km.",
        intro: "Vous voulez rejoindre Marrakech en voiture depuis Casablanca ? Retrouvez ici les voitures proposées par les agences de Casablanca, avec le prix en dirhams affiché dans chaque annonce. Le trajet fait environ 240 km par l'autoroute et prend environ 2 h 45. Les voitures disponibles à Casablanca apparaissent plus bas, et leur nombre évolue avec le temps.",
        availableHeading: "Voitures disponibles à Casablanca",
        availableBody: "Les voitures ci-dessous sont celles que proposent les agences de Casablanca, chacune avec son prix par jour en dirhams. Chaque nouvelle agence ajoute ses propres offres.",
        howHeading: "Comment se passe la demande",
        howSteps: [
          "Choisissez la voiture qui vous convient parmi les annonces.",
          "Indiquez vos dates de location.",
          "L'agence vous répond et confirme si la voiture est disponible.",
          "Vous convenez avec elle de la ville de retour et des éventuels frais de livraison.",
        ],
        returnHeading: "Retour dans une autre ville",
        returnBody: "Vous comptez rendre la voiture à Marrakech plutôt qu'à Casablanca ? La ville de retour se règle avec l'agence, au moment de la demande. Demandez-lui les frais de retour dans une autre ville avant de confirmer, car chaque agence applique ses propres conditions. Si ce point compte pour vous, précisez-le dans la demande pour avoir la réponse dès le départ.",
        roadHeading: "La route",
        roadBody: "Le trajet Casablanca–Marrakech se fait par l'autoroute. Conseil : quittez Casablanca avant 7 h 30, la circulation en ville se charge ensuite. Chaque arrêt s'ajoute au temps de trajet, pensez-y en calculant votre horaire.",
        faqHeading: "Questions fréquentes",
        faq: [
          { q: "Combien coûte une location de voiture de Casablanca à Marrakech ?", a: "Le prix apparaît dans chaque annonce, en dirhams par jour. Comparez les voitures affichées plus haut et choisissez celle qui vous convient avant d'envoyer votre demande." },
          { q: "Combien de temps prend le trajet Casablanca–Marrakech ?", a: "Environ 2 h 45 par l'autoroute, pour environ 240 km. Le temps varie selon la circulation et les arrêts." },
          { q: "Peut-on rendre la voiture à Marrakech ?", a: "À régler avec l'agence dans la demande. Si elle accepte un retour dans une autre ville, des frais peuvent s'appliquer. Demandez avant de confirmer." },
        ],
        conditionsHeading: "Conditions de location",
        conditionsText: "Le dépôt de garantie, les documents et toutes les conditions sont détaillés sur la page des conditions de location : /blog/conditions-location-voiture-maroc",
        conditionsPath: "/blog/conditions-location-voiture-maroc",
      },
      en: {
        h1: "Car rental from Casablanca to Marrakech",
        title: "Car rental from Casablanca to Marrakech | ALTUSplace",
        description: "Rent a car from agencies in Casablanca, compare the prices in dirhams shown in the listings and drive to Marrakech. About 240 km.",
        intro: "Heading to Marrakech by car from Casablanca? Here you will find the cars offered by agencies in Casablanca, each with its price per day in dirhams. The drive is about 240 km on the motorway and takes about 2 hours 45 minutes. The cars available in Casablanca appear below, and their number changes over time.",
        availableHeading: "Cars available in Casablanca",
        availableBody: "The cars below are the ones offered by agencies in Casablanca, each with its daily price in dirhams. Every new agency adds its own offers.",
        howHeading: "How a request works",
        howSteps: [
          "Pick the car you want from the listings.",
          "Send your rental dates.",
          "The agency replies and confirms whether the car is available.",
          "You agree with the agency on the return city and any delivery fees.",
        ],
        returnHeading: "Returning the car in another city",
        returnBody: "Thinking of returning the car in Marrakech instead of Casablanca? The return city is agreed with the agency when you send your request. Ask about return fees in another city before you confirm, because each agency sets its own terms. If this matters to you, say so in the request so you have the answer from the start.",
        roadHeading: "The drive",
        roadBody: "The Casablanca–Marrakech drive is on the motorway. Tip: leave Casablanca before 7:30 am, city traffic builds up after that. Every stop adds to your total time, so factor it into your plan.",
        faqHeading: "Frequently asked questions",
        faq: [
          { q: "How much does a car rental from Casablanca to Marrakech cost?", a: "The price is shown in each listing, in dirhams per day. Compare the cars above and choose the one that suits you before sending a request." },
          { q: "How long does the drive take?", a: "About 2 hours 45 minutes on the motorway, for about 240 km. The time varies with traffic and stops." },
          { q: "Can I return the car in Marrakech?", a: "That is agreed with the agency in your request. If it accepts a return in another city, fees may apply. Ask before you confirm." },
        ],
        conditionsHeading: "Rental terms",
        conditionsText: "The deposit, the documents and all the terms are set out on the rental terms page: /blog/conditions-location-voiture-maroc",
        conditionsPath: "/blog/conditions-location-voiture-maroc",
      },
    },
  },
  {
    slug: "casablanca-agadir",
    originCity: "الدار البيضاء",
    originSlug: "casablanca",
    distanceKm: 460,
    labels: {
      ar: { origin: "الدار البيضاء", destination: "أكادير" },
      fr: { origin: "Casablanca", destination: "Agadir" },
      en: { origin: "Casablanca", destination: "Agadir" },
    },
    distanceLabel: {
      ar: "حوالي 460 كلم",
      fr: "environ 460 km",
      en: "about 460 km",
    },
    driveTimeLabel: {
      ar: "حوالي 4 سوايع ونص",
      fr: "environ 4 h 30",
      en: "about 4 hours 30 minutes",
    },
    copy: {
      ar: {
        h1: "كراء سيارة من الدار البيضاء إلى أكادير",
        title: "كراء سيارة من الدار البيضاء إلى أكادير | ALTUSplace",
        description: "سيارة من وكالات الدار البيضاء لأكادير: حوالي 460 كلم على الطريق السيار. الأثمنة بالدرهم من الإعلانات المتوفرة دابا.",
        intro: "عندك رحلة من كازا (Casablanca) لأكادير (Agadir) وبغيت تكري سيارة؟ السيارات اللي تحت كتكريها وكالات الدار البيضاء، وكل إعلان فيه الثمن ديالو بالدرهم لليوم. المسافة حوالي 460 كلم على الطريق السيار، والطريق كياخد حوالي 4 سوايع ونص. تحت كتشوف اللي متوفر دابا فكازا، واللائحة كتتبدل من وقت لوقت.",
        availableHeading: "السيارات المتوفرة فالدار البيضاء",
        availableBody: "هاد السيارات كتكريها وكالات فكازا، وكل واحدة كتبيّن الثمن ديالها فاليوم. كل وكالة كتزيد العروض ديالها ملي كتدخل معانا.",
        howHeading: "كيفاش كتخدم الطلب",
        howSteps: [
          "ختار السيارة اللي كتناسب رحلتك من اللائحة.",
          "كتب التواريخ اللي بغيت تكري فيها.",
          "الطلب كيوصل للوكالة، وهي كتأكد واش السيارة خالية.",
          "آخر خطوة: كتفق مع الوكالة على مدينة الإرجاع، وإذا كان فيها توصيل، على الثمن ديالو.",
        ],
        returnHeading: "الإرجاع فمدينة أخرى",
        returnBody: "واش غادي تعاود ترجع السيارة لكازا ولا تخليها فأكادير؟ ما كاينش شي حاجة مضمونة من عندنا فهاد النقطة: كل وكالة وكتقرر. سولها على مدينة الإرجاع والمصاريف قبل ما تأكد الطلب. إلا كانت الإجابة مهمة ليك، كتبها فالتواريخ باش تجاوبك عليها فالبداية.",
        roadHeading: "الطريق",
        roadBody: "الطريق من الدار البيضاء لأكادير كيدوز على الطريق السيار. المسافة طويلة، فالأحسن تقسّمها على وقفات وتحتسبها فالتوقيت ديالك. حاول تخرج من كازا قبل 7:30 دالصباح، حيت الزحام كيبدا من بعد.",
        faqHeading: "الأسئلة الشائعة",
        faq: [
          { q: "بشحال كتكري سيارة من كازا لأكادير؟", a: "كل إعلان فيه الثمن ديالو بالدرهم لليوم، واللائحة كتتبدل. شوف الإعلانات اللي فوق وقارن قبل ما تصيفط الطلب." },
          { q: "شحال كتاخد الطريق من الدار البيضاء لأكادير؟", a: "حوالي 4 سوايع ونص على الطريق السيار، والمسافة حوالي 460 كلم. زيد عليهم الوقت ديال الوقفات." },
          { q: "واش يمكن نرجع السيارة فأكادير؟", a: "كيتفق عليه مع الوكالة فالطلب. ما كاينش ضمان من طرف ALTUSplace، ويمكن تكون مصاريف. سول قبل ما تأكد." },
        ],
        conditionsHeading: "سطر الشروط",
        conditionsText: "الضمانة والوثائق: كلشي مشروح فصفحة شروط الكراء /blog/conditions-location-voiture-maroc",
        conditionsPath: "/blog/conditions-location-voiture-maroc",
      },
      fr: {
        h1: "Location de voiture de Casablanca à Agadir",
        title: "Location de voiture de Casablanca à Agadir | ALTUSplace",
        description: "Voitures des agences de Casablanca pour rejoindre Agadir : environ 460 km par l'autoroute, prix en dirhams affichés dans les annonces.",
        intro: "Un trajet Casablanca–Agadir se prépare : comptez environ 460 km par l'autoroute et environ 4 h 30 de route. Sur cette page, vous trouvez les voitures proposées par les agences de Casablanca, avec le prix en dirhams de chaque annonce. Le choix dépend des voitures publiées à Casablanca.",
        availableHeading: "Voitures disponibles à Casablanca",
        availableBody: "Ces voitures viennent des agences de Casablanca. Chaque annonce affiche son prix par jour en dirhams, et de nouvelles offres s'ajoutent quand une agence publie son stock.",
        howHeading: "Comment se passe la demande",
        howSteps: [
          "Choisissez la voiture adaptée à votre trajet dans la liste.",
          "Indiquez les dates de location.",
          "La demande part à l'agence, qui confirme si la voiture est libre.",
          "Dernière étape : vous convenez avec elle de la ville de retour et, s'il y a une livraison, de son prix.",
        ],
        returnHeading: "Retour dans une autre ville",
        returnBody: "Vous voulez laisser la voiture à Agadir au lieu de la ramener à Casablanca ? ALTUSplace n'intervient pas dans ce choix : chaque agence décide. Posez la question de la ville de retour et des frais avant de confirmer. Si la réponse compte pour votre voyage, précisez-le dans votre demande pour l'avoir dès le départ.",
        roadHeading: "La route",
        roadBody: "Le trajet Casablanca–Agadir se fait par l'autoroute. La distance est longue : prévoyez une pause ou deux et comptez-les dans votre horaire. Essayez de quitter Casablanca avant 7 h 30, la circulation se charge ensuite.",
        faqHeading: "Questions fréquentes",
        faq: [
          { q: "Combien coûte une location de voiture de Casablanca à Agadir ?", a: "Chaque annonce affiche son prix par jour en dirhams, et la liste change. Regardez les voitures plus haut et comparez avant d'envoyer votre demande." },
          { q: "Combien de temps prend le trajet Casablanca–Agadir ?", a: "Environ 4 h 30 par l'autoroute, pour environ 460 km. Ajoutez le temps des pauses que vous faites." },
          { q: "Peut-on rendre la voiture à Agadir ?", a: "À voir avec l'agence dans la demande. ALTUSplace n'intervient pas dans ce choix, et des frais peuvent s'appliquer. Demandez avant de confirmer." },
        ],
        conditionsHeading: "Conditions de location",
        conditionsText: "Le dépôt de garantie et les documents sont expliqués sur la page des conditions de location : /blog/conditions-location-voiture-maroc",
        conditionsPath: "/blog/conditions-location-voiture-maroc",
      },
      en: {
        h1: "Car rental from Casablanca to Agadir",
        title: "Car rental from Casablanca to Agadir | ALTUSplace",
        description: "Cars from Casablanca agencies for the drive to Agadir: about 460 km on the motorway, with prices in dirhams shown in each listing.",
        intro: "A drive to Agadir takes planning: about 460 km on the motorway and about 4 hours 30 minutes behind the wheel. This page shows the cars offered by agencies in Casablanca, each with its price per day in dirhams. What you see depends on the cars published in Casablanca.",
        availableHeading: "Cars available in Casablanca",
        availableBody: "These cars come from agencies in Casablanca. Every listing shows its daily price in dirhams, and new offers appear when an agency publishes its stock.",
        howHeading: "How a request works",
        howSteps: [
          "Pick the car that fits your trip from the list.",
          "Send the dates you want.",
          "Your request goes to the agency, which confirms whether the car is available.",
          "Last step: you agree with the agency on the return city and, if there is a delivery, on its price.",
        ],
        returnHeading: "Returning the car in another city",
        returnBody: "Want to leave the car in Agadir instead of driving it back to Casablanca? ALTUSplace does not decide this: each agency sets its own rule. Ask about the return city and any fees before you confirm. If the answer matters for your trip, put it in your request so you have it from the start.",
        roadHeading: "The drive",
        roadBody: "The Casablanca–Agadir drive is on the motorway. The distance is long: plan one or two stops and count them in your schedule. Try to leave Casablanca before 7:30 am, city traffic builds up after that.",
        faqHeading: "Frequently asked questions",
        faq: [
          { q: "How much does a car rental from Casablanca to Agadir cost?", a: "Each listing shows its daily price in dirhams, and the list changes. Look at the cars above and compare before you send a request." },
          { q: "How long is the drive?", a: "About 4 hours 30 minutes on the motorway, for about 460 km. Add the time of the stops you make." },
          { q: "Can I return the car in Agadir?", a: "That is agreed with the agency in your request. ALTUSplace does not decide it, and fees may apply. Ask before you confirm." },
        ],
        conditionsHeading: "Rental terms",
        conditionsText: "The deposit and the documents are explained on the rental terms page: /blog/conditions-location-voiture-maroc",
        conditionsPath: "/blog/conditions-location-voiture-maroc",
      },
    },
  },
  {
    slug: "casablanca-tangier",
    originCity: "الدار البيضاء",
    originSlug: "casablanca",
    distanceKm: 340,
    labels: {
      ar: { origin: "الدار البيضاء", destination: "طنجة" },
      fr: { origin: "Casablanca", destination: "Tanger" },
      en: { origin: "Casablanca", destination: "Tangier" },
    },
    distanceLabel: {
      ar: "حوالي 340 كلم",
      fr: "environ 340 km",
      en: "about 340 km",
    },
    driveTimeLabel: {
      ar: "حوالي 3 سوايع ونص",
      fr: "environ 3 h 30",
      en: "about 3 hours 30 minutes",
    },
    copy: {
      ar: {
        h1: "كراء سيارة من الدار البيضاء إلى طنجة",
        title: "كراء سيارة من الدار البيضاء إلى طنجة | ALTUSplace",
        description: "سيارة من وكالات الدار البيضاء لطنجة: حوالي 340 كلم. الأثمنة بالدرهم من الإعلانات المتوفرة، والطلب كيتصيفط للوكالة.",
        intro: "باغي تطلع من كازا (Casablanca) لطنجة (Tanger) بسيارة؟ هنا كتلقى السيارات اللي كتكريها وكالات الدار البيضاء، وكل إعلان فيه الثمن ديالو بالدرهم لليوم. المسافة حوالي 340 كلم، والطريق كياخد حوالي 3 سوايع ونص. اللائحة كتتبدل حسب اللي كيتنشر من وكالات كازا.",
        availableHeading: "السيارات المتوفرة فالدار البيضاء",
        availableBody: "هاد السيارات من وكالات فكازا، وكل إعلان فيه الثمن ديالو فاليوم بالدرهم. اللي كتشوف تحت هو اللي متنشر دابا، وكيتزاد جديد ملي كتنشر وكالة عروضها.",
        howHeading: "كيفاش كتخدم الطلب",
        howSteps: [
          "ختار السيارة اللي عجباتك من اللائحة.",
          "صيفط التواريخ ديال الكراء.",
          "الوكالة كتتواصل معاك وكتقول ليك واش السيارة متوفرة.",
          "من بعد كتفق مع الوكالة على فين غادي ترجعها، وإذا كان توصيل، على الثمن ديالو.",
        ],
        returnHeading: "الإرجاع فمدينة أخرى",
        returnBody: "واش غادي ترجع السيارة فطنجة ولا فكازا؟ هادشي كيتقرر مع الوكالة، ماشي معانا. سول على مدينة الإرجاع والمصاريف قبل ما تأكد، حيت كل وكالة عندها سياستها. وإلا كان مهم ليك، كتبو فطلبك باش يكون الجواب واضح من اللول.",
        roadHeading: "الطريق",
        roadBody: "الطريق لطنجة طويل، فحسب وقفة ولا جوج فالتوقيت ديالك. وإلا كنت خارج من كازا فالصباح، حاول تكون برا المدينة قبل 7:30 باش تتجاوز الزحام. وإذا كنت مسافر فالليل، حدد فين غادي توقف قبل ما تخرج.",
        faqHeading: "الأسئلة الشائعة",
        faq: [
          { q: "بشحال كتكري سيارة من كازا لطنجة؟", a: "الثمن مكتوب فكل إعلان بالدرهم لليوم. قارن بين السيارات اللي فوق، وإلا لقيت واحدة مناسبة صيفط الطلب ديالك للوكالة." },
          { q: "شحال كتاخد الطريق من الدار البيضاء لطنجة؟", a: "حوالي 3 سوايع ونص، على مسافة حوالي 340 كلم. الوقت كيتبدل حسب الوقفات والزحام." },
          { q: "واش نقدر نرجع السيارة فطنجة؟", a: "كيتفق عليه مع الوكالة فالطلب، ماشي مع ALTUSplace. يمكن تكون مصاريف على الإرجاع فمدينة أخرى، فسول قبل ما تأكد." },
        ],
        conditionsHeading: "سطر الشروط",
        conditionsText: "الضمانة والوثائق عندهم صفحة خاصة: /blog/conditions-location-voiture-maroc",
        conditionsPath: "/blog/conditions-location-voiture-maroc",
      },
      fr: {
        h1: "Location de voiture de Casablanca à Tanger",
        title: "Location de voiture de Casablanca à Tanger | ALTUSplace",
        description: "Louez une voiture à Casablanca pour Tanger : environ 340 km. Les prix en dirhams viennent des annonces, et la demande part directement à l'agence.",
        intro: "Vous montez à Tanger depuis Casablanca ? Les voitures de cette page sont proposées par les agences de Casablanca, chacune avec son prix en dirhams par jour. Le trajet fait environ 340 km et prend environ 3 h 30. Ce que vous voyez ici suit les annonces publiées à Casablanca.",
        availableHeading: "Voitures disponibles à Casablanca",
        availableBody: "Ces voitures viennent d'agences de Casablanca. Chaque annonce indique son prix par jour en dirhams. De nouvelles voitures apparaissent dès qu'une agence met son stock en ligne.",
        howHeading: "Comment se passe la demande",
        howSteps: [
          "Choisissez votre voiture dans la liste.",
          "Envoyez vos dates de location.",
          "L'agence revient vers vous avec la réponse sur la disponibilité.",
          "Vous convenez ensuite avec elle de la ville de retour et, s'il y a une livraison, de son prix.",
        ],
        returnHeading: "Retour dans une autre ville",
        returnBody: "Vous préférez rendre la voiture à Tanger plutôt qu'à Casablanca ? C'est l'agence qui tranche, pas ALTUSplace. Demandez la ville de retour et les frais avant de confirmer : chaque agence applique sa propre politique. Si ce point est important, notez-le dans votre demande pour avoir la réponse dès le départ.",
        roadHeading: "La route",
        roadBody: "Le trajet jusqu'à Tanger est long : prévoyez une pause ou deux et comptez-les dans votre horaire. Si vous partez le matin, essayez de sortir de Casablanca avant 7 h 30, la circulation se charge ensuite. Et si vous roulez de nuit, décidez de vos arrêts avant le départ.",
        faqHeading: "Questions fréquentes",
        faq: [
          { q: "Combien coûte une location de voiture de Casablanca à Tanger ?", a: "Le prix est indiqué dans chaque annonce, en dirhams par jour. Comparez les voitures affichées plus haut, puis envoyez votre demande à l'agence." },
          { q: "Combien de temps prend le trajet ?", a: "Environ 3 h 30 pour environ 340 km. Le temps dépend de la circulation et des pauses." },
          { q: "Peut-on rendre la voiture à Tanger ?", a: "C'est l'agence qui décide, dans votre demande. Un retour dans une autre ville peut entraîner des frais. Demandez avant de confirmer." },
        ],
        conditionsHeading: "Conditions de location",
        conditionsText: "Les conditions de location (dépôt de garantie, documents) sont sur cette page : /blog/conditions-location-voiture-maroc",
        conditionsPath: "/blog/conditions-location-voiture-maroc",
      },
      en: {
        h1: "Car rental from Casablanca to Tangier",
        title: "Car rental from Casablanca to Tangier | ALTUSplace",
        description: "Rent a car in Casablanca for Tangier: about 340 km. Prices in dirhams come from the listings, and your request goes straight to the agency.",
        intro: "Heading up to Tangier from Casablanca? The cars on this page come from agencies in Casablanca, each with its daily price in dirhams. The drive is about 340 km and takes about 3 hours 30 minutes. What you see follows the cars published by agencies in Casablanca.",
        availableHeading: "Cars available in Casablanca",
        availableBody: "Every car here comes from an agency in Casablanca, and each listing shows its daily price in dirhams. New cars appear when an agency puts its stock online.",
        howHeading: "How a request works",
        howSteps: [
          "Choose your car from the list.",
          "Send your rental dates.",
          "The agency replies with the answer on availability.",
          "You then agree with the agency on the return city and, if there is a delivery, on its price.",
        ],
        returnHeading: "Returning the car in another city",
        returnBody: "Would you rather drop the car in Tangier than bring it back to Casablanca? The agency decides that, not ALTUSplace. Ask about the return city and any fees before you confirm, because each agency follows its own policy. If it matters to you, write it in your request so you have the answer from the start.",
        roadHeading: "The drive",
        roadBody: "The drive to Tangier is long: plan one or two stops and count them in your schedule. If you set off in the morning, try to get out of Casablanca before 7:30 am, traffic builds up after that. And if you drive at night, decide where you will stop before you leave.",
        faqHeading: "Frequently asked questions",
        faq: [
          { q: "How much does a car rental from Casablanca to Tangier cost?", a: "The price is shown in each listing, in dirhams per day. Compare the cars above, then send your request to the agency." },
          { q: "How long does the drive take?", a: "About 3 hours 30 minutes for about 340 km. The time depends on traffic and on the stops you make." },
          { q: "Can I return the car in Tangier?", a: "The agency decides that, in your request. A return in another city may come with fees. Ask before you confirm." },
        ],
        conditionsHeading: "Rental terms",
        conditionsText: "The rental terms, including the deposit and the documents, are on this page: /blog/conditions-location-voiture-maroc",
        conditionsPath: "/blog/conditions-location-voiture-maroc",
      },
    },
  },
  {
    slug: "marrakech-agadir",
    originCity: "مراكش",
    originSlug: "marrakech",
    distanceKm: 250,
    labels: {
      ar: { origin: "مراكش", destination: "أكادير" },
      fr: { origin: "Marrakech", destination: "Agadir" },
      en: { origin: "Marrakech", destination: "Agadir" },
    },
    distanceLabel: {
      ar: "حوالي 250 كلم",
      fr: "environ 250 km",
      en: "about 250 km",
    },
    driveTimeLabel: {
      ar: "حوالي ساعتين و45 دقيقة",
      fr: "environ 2 h 45",
      en: "about 2 hours 45 minutes",
    },
    copy: {
      ar: {
        h1: "كراء سيارة من مراكش إلى أكادير",
        title: "كراء سيارة من مراكش إلى أكادير | ALTUSplace",
        description: "من مراكش لأكادير: حوالي 250 كلم على الطريق السيار. اختار سيارة من وكالات مراكش وشوف الثمن بالدرهم، والطلب كيتصيفط للوكالة.",
        intro: "عندك مشوار من مراكش (Marrakech) لأكادير (Agadir)؟ السيارات اللي تحت كتكريها وكالات مراكش، وكل إعلان فيه الثمن ديالو بالدرهم لليوم. المسافة حوالي 250 كلم على الطريق السيار، والوقت حوالي ساعتين و45 دقيقة. كل وكالة كتنشر عروضها، واللائحة كتتبدل حسب اللي كاين دابا فمراكش.",
        availableHeading: "السيارات المتوفرة فمراكش",
        availableBody: "هاد السيارات من وكالات مراكش، وكل إعلان كتبيّن الثمن ديالو فاليوم بالدرهم. اللائحة كتتوسع ملي كتنشر وكالات جديدة.",
        howHeading: "كيفاش كتخدم الطلب",
        howSteps: [
          "ختار السيارة اللي كتناسب المشوار من اللائحة.",
          "حدد التواريخ اللي بغيت تكري فيها.",
          "الوكالة كتجاوبك وكتأكد واش السيارة خالية.",
          "آخر شي: كتفق مع الوكالة على فين غادي ترجع السيارة، وإذا كان توصيل، على الثمن ديالو.",
        ],
        returnHeading: "الإرجاع فمدينة أخرى",
        returnBody: "واش غادي ترجع السيارة فأكادير ولا فمراكش؟ هاد القرار عند الوكالة، ماشي عند ALTUSplace. سولها على مدينة الإرجاع والمصاريف قبل ما تأكد، حيت كل وكالة عندها شروطها. وإلا كان هادشي مهم ليك، كتبو فالطلب باش تجاوبك عليه من اللول.",
        roadHeading: "الطريق",
        roadBody: "الطريق من مراكش لأكادير كيدوز على الطريق السيار. حاول تخرج من مراكش بكري، حيت المشوار طويل. وإلا بغيت توقف، حسب الوقفة فالتوقيت باش توصل فالوقت اللي بغيت.",
        faqHeading: "الأسئلة الشائعة",
        faq: [
          { q: "بشحال كتكري سيارة من مراكش لأكادير؟", a: "الثمن كيبان فكل إعلان بالدرهم لليوم. شوف السيارات اللي فوق وقارن بيناتهم، ومن بعد صيفط طلبك للوكالة." },
          { q: "شحال كتاخد الطريق من مراكش لأكادير؟", a: "حوالي ساعتين و45 دقيقة، على حوالي 250 كلم من الطريق السيار. حساب الوقت كيتبدل حسب الوقفات والزحام." },
          { q: "واش يمكن نرجع السيارة فأكادير؟", a: "هادشي كيتفق عليه مع الوكالة فالطلب. يمكن تكون مصاريف على الإرجاع فمدينة أخرى، فسولها قبل ما تأكد." },
        ],
        conditionsHeading: "سطر الشروط",
        conditionsText: "شروط الكراء والضمانة والوثائق مشروحين هنا: /blog/conditions-location-voiture-maroc",
        conditionsPath: "/blog/conditions-location-voiture-maroc",
      },
      fr: {
        h1: "Location de voiture de Marrakech à Agadir",
        title: "Location de voiture de Marrakech à Agadir | ALTUSplace",
        description: "De Marrakech à Agadir : environ 250 km par l'autoroute. Choisissez une voiture chez les agences de Marrakech, prix en dirhams dans chaque annonce.",
        intro: "Vous descendez de Marrakech vers Agadir ? Cette page rassemble les voitures proposées par les agences de Marrakech, avec le prix en dirhams de chaque annonce. Le trajet fait environ 250 km par l'autoroute et prend environ 2 h 45. L'offre suit ce que les agences de Marrakech publient.",
        availableHeading: "Voitures disponibles à Marrakech",
        availableBody: "Ces voitures viennent d'agences de Marrakech. Chaque annonce affiche son prix par jour en dirhams. La liste s'agrandit quand de nouvelles agences publient leur stock.",
        howHeading: "Comment se passe la demande",
        howSteps: [
          "Choisissez la voiture qui correspond à votre trajet.",
          "Indiquez vos dates de location.",
          "L'agence répond et confirme si la voiture est disponible.",
          "Vous convenez ensuite avec elle de la ville de retour et, s'il y a une livraison, de son prix.",
        ],
        returnHeading: "Retour dans une autre ville",
        returnBody: "Vous préférez rendre la voiture à Agadir plutôt qu'à Marrakech ? C'est l'agence qui décide, pas ALTUSplace. Demandez le retour dans une autre ville et les frais éventuels avant de confirmer. Si c'est important pour vous, indiquez-le dans la demande pour avoir la réponse dès le départ.",
        roadHeading: "La route",
        roadBody: "Le trajet Marrakech–Agadir se fait par l'autoroute. La route est longue : partez tôt de Marrakech et ajoutez vos pauses à votre horaire.",
        faqHeading: "Questions fréquentes",
        faq: [
          { q: "Combien coûte une location de voiture de Marrakech à Agadir ?", a: "Le prix figure dans chaque annonce, en dirhams par jour. Regardez les voitures ci-dessus et comparez avant d'envoyer votre demande." },
          { q: "Combien de temps prend le trajet Marrakech–Agadir ?", a: "Environ 2 h 45 par l'autoroute, pour environ 250 km. Le temps varie avec la circulation et les pauses." },
          { q: "Peut-on rendre la voiture à Agadir ?", a: "C'est l'agence qui tranche, dans votre demande. Un retour dans une autre ville peut être facturé. Demandez avant de confirmer." },
        ],
        conditionsHeading: "Conditions de location",
        conditionsText: "Les conditions de location, dont le dépôt de garantie et les documents, sont ici : /blog/conditions-location-voiture-maroc",
        conditionsPath: "/blog/conditions-location-voiture-maroc",
      },
      en: {
        h1: "Car rental from Marrakech to Agadir",
        title: "Car rental from Marrakech to Agadir | ALTUSplace",
        description: "From Marrakech to Agadir: about 250 km on the motorway. Pick a car from Marrakech agencies, with prices in dirhams in each listing.",
        intro: "Driving down from Marrakech to Agadir? This page gathers the cars offered by agencies in Marrakech, each with its price per day in dirhams. The drive is about 250 km on the motorway and takes about 2 hours 45 minutes. The offer follows what agencies in Marrakech publish.",
        availableHeading: "Cars available in Marrakech",
        availableBody: "These cars come from agencies in Marrakech. Every listing shows its daily price in dirhams. The list grows as new agencies put their stock online.",
        howHeading: "How a request works",
        howSteps: [
          "Pick the car that matches your trip.",
          "Send your rental dates.",
          "The agency replies and confirms whether the car is available.",
          "You then agree with the agency on the return city and, if there is a delivery, on its price.",
        ],
        returnHeading: "Returning the car in another city",
        returnBody: "Would you rather leave the car in Agadir than drive it back to Marrakech? The agency decides that, not ALTUSplace. Ask about a return in another city and any fees before you confirm. If it matters to you, put it in your request so you have the answer from the start.",
        roadHeading: "The drive",
        roadBody: "The Marrakech–Agadir drive is on the motorway. The route is long: set off early from Marrakech and add your stops to your schedule.",
        faqHeading: "Frequently asked questions",
        faq: [
          { q: "How much does a car rental from Marrakech to Agadir cost?", a: "The price is shown in each listing, in dirhams per day. Look at the cars above and compare before you send your request." },
          { q: "How long does the drive take?", a: "About 2 hours 45 minutes on the motorway, for about 250 km. The time varies with traffic and stops." },
          { q: "Can I return the car in Agadir?", a: "The agency decides that, in your request. A return in another city may come with a fee. Ask before you confirm." },
        ],
        conditionsHeading: "Rental terms",
        conditionsText: "The rental terms, including the deposit and the documents, are here: /blog/conditions-location-voiture-maroc",
        conditionsPath: "/blog/conditions-location-voiture-maroc",
      },
    },
  },
  {
    slug: "marrakech-essaouira",
    originCity: "مراكش",
    originSlug: "marrakech",
    distanceKm: 185,
    labels: {
      ar: { origin: "مراكش", destination: "الصويرة" },
      fr: { origin: "Marrakech", destination: "Essaouira" },
      en: { origin: "Marrakech", destination: "Essaouira" },
    },
    distanceLabel: {
      ar: "حوالي 185 كلم",
      fr: "environ 185 km",
      en: "about 185 km",
    },
    driveTimeLabel: {
      ar: "حوالي ساعتين و45 دقيقة",
      fr: "environ 2 h 45",
      en: "about 2 hours 45 minutes",
    },
    copy: {
      ar: {
        h1: "كراء سيارة من مراكش إلى الصويرة",
        title: "كراء سيارة من مراكش إلى الصويرة | ALTUSplace",
        description: "من مراكش للصويرة: حوالي 185 كلم. اختار سيارة من وكالات مراكش، شوف الثمن بالدرهم من الإعلانات، وصيفط الطلب للوكالة.",
        intro: "باغي تدوز نهار ولا ويكاند فالصويرة؟ المسافة من مراكش للصويرة حوالي 185 كلم، والطريق كياخد حوالي ساعتين و45 دقيقة بلا وقفات طويلة. هنا كتلقى السيارات اللي كتكريها وكالات مراكش، وكل إعلان فيه الثمن ديالو بالدرهم لليوم. اللائحة كتتبدل حسب اللي كيتنشر من العروض.",
        availableHeading: "السيارات المتوفرة فمراكش",
        availableBody: "هاد السيارات كتكريها وكالات مراكش، وكل إعلان كتبيّن الثمن ديالو بالدرهم لليوم. العروض كتزاد ملي كتنشر وكالة جديدة.",
        howHeading: "كيفاش كتخدم الطلب",
        howSteps: [
          "ختار السيارة اللي كتناسب ديك النهار.",
          "صيفط التواريخ اللي غادي تكري فيها.",
          "الوكالة كتجاوبك وكتأكد ليك واش كاينة.",
          "من بعد كتفقو على مدينة الإرجاع، وإذا كان توصيل، على الثمن ديالو.",
        ],
        returnHeading: "الإرجاع فمدينة أخرى",
        returnBody: "واش غادي ترجع السيارة للصويرة ولا لمراكش؟ هادشي كيتفق عليه مع الوكالة فالطلب، والرد كيكون منها ماشي من ALTUSplace. سولها على مدينة الإرجاع والمصاريف قبل ما تأكد. وإلا كان مهم ليك، كتبو فالطلب باش تجاوبك من اللول.",
        roadHeading: "الطريق",
        roadBody: "المشوار للصويرة قصير، فكتقدر تخرج من مراكش فالصباح وتكون عندك نهار كامل تما. نصيحة: خرج بكري باش تستافد من النهار. وإلا بغيت توقف فطريقك، حسب الوقفة فالتوقيت ديالك.",
        faqHeading: "الأسئلة الشائعة",
        faq: [
          { q: "بشحال كتكري سيارة من مراكش للصويرة؟", a: "الثمن مكتوب فكل إعلان بالدرهم لليوم. شوف السيارات اللي فوق وقارن، ومن بعد صيفط الطلب ديالك للوكالة." },
          { q: "شحال كتاخد الطريق من مراكش للصويرة؟", a: "حوالي ساعتين و45 دقيقة، على حوالي 185 كلم. الوقت كيتبدل حسب الوقفات اللي كتدير." },
          { q: "واش نقدر نرجع السيارة فالصويرة؟", a: "كيتفق عليه مع الوكالة فالطلب، حيت كل وكالة عندها شروطها. يمكن تكون مصاريف، فسولها قبل ما تأكد." },
        ],
        conditionsHeading: "سطر الشروط",
        conditionsText: "كل ما يخص الضمانة والوثائق كاين فصفحة شروط الكراء: /blog/conditions-location-voiture-maroc",
        conditionsPath: "/blog/conditions-location-voiture-maroc",
      },
      fr: {
        h1: "Location de voiture de Marrakech à Essaouira",
        title: "Location de voiture de Marrakech à Essaouira | ALTUSplace",
        description: "De Marrakech à Essaouira : environ 185 km. Voitures des agences de Marrakech, prix en dirhams affichés dans les annonces, demande envoyée à l'agence.",
        intro: "Vous partez de Marrakech pour Essaouira ? Le trajet fait environ 185 km et prend environ 2 h 45. Sur cette page, vous trouvez les voitures proposées par les agences de Marrakech, avec le prix en dirhams de chaque annonce. La liste suit les offres publiées.",
        availableHeading: "Voitures disponibles à Marrakech",
        availableBody: "Ces voitures viennent d'agences de Marrakech. Chaque annonce affiche son prix par jour en dirhams. De nouvelles annonces apparaissent au fur et à mesure que les agences mettent leur stock en ligne.",
        howHeading: "Comment se passe la demande",
        howSteps: [
          "Choisissez la voiture qui convient à votre journée.",
          "Envoyez les dates de votre location.",
          "L'agence vous dit si la voiture est disponible.",
          "Puis vous fixez avec elle la ville de retour, et le prix d'une éventuelle livraison.",
        ],
        returnHeading: "Retour dans une autre ville",
        returnBody: "Vous voulez rendre la voiture à Essaouira plutôt qu'à Marrakech ? La réponse vient de l'agence, pas d'ALTUSplace. Demandez la ville de retour et les frais avant de confirmer. Si c'est important, notez-le dans votre demande pour avoir la réponse dès le départ.",
        roadHeading: "La route",
        roadBody: "Le trajet dure environ 2 h 45, ce qui laisse la journée sur place. Si vous partez tôt de Marrakech, vous arrivez avec du temps devant vous. Prévoyez vos pauses dans l'horaire.",
        faqHeading: "Questions fréquentes",
        faq: [
          { q: "Combien coûte une location de voiture de Marrakech à Essaouira ?", a: "Le prix est indiqué dans chaque annonce, en dirhams par jour. Comparez les voitures ci-dessus, puis envoyez votre demande à l'agence." },
          { q: "Combien de temps prend le trajet ?", a: "Environ 2 h 45 pour environ 185 km. Le temps dépend des pauses que vous faites." },
          { q: "Peut-on rendre la voiture à Essaouira ?", a: "L'agence répond dans le cadre de votre demande. Un retour dans une autre ville peut entraîner des frais. Demandez avant de confirmer." },
        ],
        conditionsHeading: "Conditions de location",
        conditionsText: "Le dépôt de garantie et les documents sont détaillés ici : /blog/conditions-location-voiture-maroc",
        conditionsPath: "/blog/conditions-location-voiture-maroc",
      },
      en: {
        h1: "Car rental from Marrakech to Essaouira",
        title: "Car rental from Marrakech to Essaouira | ALTUSplace",
        description: "From Marrakech to Essaouira: about 185 km. Cars from Marrakech agencies, prices in dirhams shown in the listings, request sent to the agency.",
        intro: "Heading from Marrakech to Essaouira? The drive is about 185 km and takes about 2 hours 45 minutes. This page shows the cars offered by agencies in Marrakech, each with its price per day in dirhams. The list follows the offers published.",
        availableHeading: "Cars available in Marrakech",
        availableBody: "These cars come from agencies in Marrakech. Each listing shows its daily price in dirhams. New listings appear as agencies put their stock online.",
        howHeading: "How a request works",
        howSteps: [
          "Choose the car that suits your day.",
          "Send the dates of your rental.",
          "The agency tells you whether the car is available.",
          "You then settle the return city with the agency, and the price of any delivery.",
        ],
        returnHeading: "Returning the car in another city",
        returnBody: "Want to leave the car in Essaouira rather than drive it back to Marrakech? The answer comes from the agency, not ALTUSplace. Ask about the return city and any fees before you confirm. If it matters, put it in your request so you have the answer from the start.",
        roadHeading: "The drive",
        roadBody: "The drive takes about 2 hours 45 minutes, which leaves you the day there. Leave Marrakech early and you arrive with time to spare. Plan your stops into the schedule.",
        faqHeading: "Frequently asked questions",
        faq: [
          { q: "How much does a car rental from Marrakech to Essaouira cost?", a: "Each listing shows its price in dirhams per day, and the offers change. Compare the cars above, then send your request to the agency." },
          { q: "How long does the drive take?", a: "About 2 hours 45 minutes for about 185 km. The time depends on the stops you make." },
          { q: "Can I return the car in Essaouira?", a: "The agency answers that as part of your request. A return in another city may come with fees. Ask before you confirm." },
        ],
        conditionsHeading: "Rental terms",
        conditionsText: "The deposit and the documents are set out here: /blog/conditions-location-voiture-maroc",
        conditionsPath: "/blog/conditions-location-voiture-maroc",
      },
    },
  },
];

/** Every route URL in every locale, for the sitemap and the tests. */
function buildRoutePaths(): string[] {
  const paths: string[] = [];
  for (const page of ROUTE_PAGES) {
    for (const locale of ROUTE_LOCALES) paths.push(routePathFor(page.slug, locale));
  }
  return paths;
}

/**
 * The URL of one route in one language. Arabic, the site default, sits at the
 * bare path; the others are prefixed. Every consumer (page links, language
 * switcher, sitemap, hreflang) goes through here so a URL is spelled once.
 */
export function routePathFor(slug: string, locale: RouteLocale = "ar"): string {
  return locale === "ar" ? `/route/${slug}` : `/${locale}/route/${slug}`;
}

/**
 * The three locale URLs of one route plus the x-default, which points at the
 * Arabic page: a visitor with no matching language lands on the site default.
 */
export function routeAlternates(slug: string): { hreflang: string; path: string }[] {
  const page = routePageFromSlug(slug);
  // Only languages that have copy: an alternate pointing at a 404 is a lie to
  // the crawler, and x-default follows the same rule.
  const locales = page ? routeAvailableLocales(page) : [];
  const alternates: { hreflang: string; path: string }[] = locales.map((locale) => ({
    hreflang: locale as string,
    path: routePathFor(slug, locale),
  }));
  const fallback = locales.includes("ar") ? "ar" : locales[0];
  if (fallback) alternates.push({ hreflang: "x-default", path: routePathFor(slug, fallback) });
  return alternates;
}

/** The fifteen URLs the sitemap lists, in catalog order. */
export const ROUTE_PAGE_PATHS: readonly string[] = buildRoutePaths();

/** Splits `/route/x` or `/fr/route/x` into its locale and slug, or null. */
export function parseRoutePath(pathname: string): { locale: RouteLocale; slug: string } | null {
  const path = (pathname || "/").split(/[?#]/)[0].replace(/\/+$/, "");
  const match = path.match(/^\/(?:(fr|en)\/)?route\/([^/]+)$/);
  if (!match) return null;
  return { locale: (match[1] as RouteLocale | undefined) ?? "ar", slug: match[2] };
}

export function routePageFromSlug(slug: string | null | undefined): RoutePage | null {
  if (!slug) return null;
  return ROUTE_PAGES.find((page) => page.slug === slug) ?? null;
}

/**
 * The copy of one route in one language, or null when that language has none.
 *
 * There is deliberately no fallback to Arabic: a page served at /fr/route/x
 * with Arabic text and lang="fr" is worse than a 404, and it is exactly what
 * the locale URLs were built to avoid. A language with no copy is a 404, and it
 * stays out of the sitemap and out of the hreflang set.
 */
export function routeCopyFor(page: RoutePage, locale: RouteLocale): RouteCopy | null {
  return page.copy[locale] ?? null;
}

/** The languages this route is actually written in, in catalog order. */
export function routeAvailableLocales(page: RoutePage): RouteLocale[] {
  return ROUTE_LOCALES.filter((locale) => Boolean(page.copy[locale]));
}

/**
 * The page's own words as plain semantic HTML, for the prerendered body.
 *
 * The route pages used to answer a crawler with a correct <title> and an empty
 * `<div id="root">`: the copy lived only in the page component, which needs
 * JavaScript. This renderer is the second consumer of the copy above, so the
 * response a crawler reads and the page a person reads cannot say different
 * things. `server/_core/prerender.ts` uses it at runtime and
 * `scripts/prerender.mjs` uses it for the static shells.
 *
 * It lives here rather than in a module of its own because this file must stay
 * free of imports (see the header): the build script loads it directly with
 * Node, which resolves a `.ts` file but not an extensionless import inside one.
 *
 * No copy is written here and none is summarised: every string comes from
 * `RouteCopy`, in the locale the URL names. The markup stays semantic (h1, h2,
 * h3, p, ol/li, a) because this is what a reader without JavaScript gets, and
 * the section order follows the page so the two views match.
 */
export function renderRouteBody(page: RoutePage, locale: RouteLocale): string {
  const copy = routeCopyFor(page, locale);
  // A language with no copy has no page: the caller answers it as a 404, the
  // same way the client page does, rather than serving an empty article.
  if (!copy) return "";

  const steps = copy.howSteps.map((step) => `<li>${escapeHtml(step)}</li>`).join("");
  const faq = copy.faq
    .map((entry) => `<h3>${escapeHtml(entry.q)}</h3><p>${escapeHtml(entry.a)}</p>`)
    .join("");

  return [
    "<article>",
    `<h1>${escapeHtml(copy.h1)}</h1>`,
    `<p>${escapeHtml(copy.intro)}</p>`,
    `<section><h2>${escapeHtml(copy.availableHeading)}</h2><p>${escapeHtml(copy.availableBody)}</p></section>`,
    `<section><h2>${escapeHtml(copy.returnHeading)}</h2><p>${escapeHtml(copy.returnBody)}</p></section>`,
    `<section><h2>${escapeHtml(copy.roadHeading)}</h2><p>${escapeHtml(copy.roadBody)}</p></section>`,
    `<section><h2>${escapeHtml(copy.howHeading)}</h2><ol>${steps}</ol>${conditionsLine(copy)}</section>`,
    `<section><h2>${escapeHtml(copy.faqHeading)}</h2>${faq}</section>`,
    "</article>",
  ].join("");
}

/**
 * The same escape `server/_core/prerender.ts` uses, kept local because this
 * module must not import anything.
 */
function escapeHtml(value: unknown): string {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (character) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character] as string,
  );
}

/**
 * The conditions sentence with its link on the path it names. The copy stores
 * the full sentence, so the link is cut out of it rather than composed around
 * it: a translation that moves the path keeps working.
 */
function conditionsLine(copy: RouteCopy): string {
  const text = copy.conditionsText;
  const at = text.indexOf(copy.conditionsPath);
  if (at < 0) return `<p>${escapeHtml(text)}</p>`;
  const before = escapeHtml(text.slice(0, at));
  const after = escapeHtml(text.slice(at + copy.conditionsPath.length));
  return `<p>${before}<a href="${escapeHtml(copy.conditionsPath)}">${escapeHtml(copy.conditionsPath)}</a>${after}</p>`;
}
