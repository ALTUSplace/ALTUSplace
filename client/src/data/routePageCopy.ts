/**
 * Route landing page copy, three languages, one entry per slug.
 */
export type PageLanguage = "ar" | "fr" | "en";

export type PageCopyBlock = {
  title: string;
  intro: string;
  sections: readonly { h: string; p: string }[];
  faq: readonly { q: string; a: string }[];
};

export type PageCopy = {
  facts: Record<string, string | number | null>;
  ar: PageCopyBlock;
  fr: PageCopyBlock;
  en: PageCopyBlock;
};

/**
 * Per-route copy for the /route/<slug> pages.
 *
 * Generated from the content agent's JSON. Do not hand-edit: a sentence reused
 * across pages with the name swapped is exactly what the copy was written to
 * avoid, and the prerender guard compares pages for identical text. Rules
 * carried from the source: no car price, no market average, no availability
 * promise, and the ADM toll source line stays wherever a toll figure shows.
 */
export const ROUTE_PAGE_COPY: Record<string, PageCopy> = {
  "casablanca-marrakech": {
    facts: {"distance_km": 238, "duration": "2 h 50", "toll_class1_mad": 83, "toll_basis": "Nouaceur → Marrakech Palmeraie, ADM class 1. Tamensourte is 84 and Targa 89 on the same grid.", "road": "A7 motorway the whole way: out of Casablanca past Nouaceur, then Berrechid, Settat, Ben Guerir, and down to Marrakech."},
    ar: {
      title: "كراء سيارة من الدار البيضاء إلى مراكش",
      intro: "المسافة حوالي 238 كلم، والطريق كله أوتوبان A7 من النواصر مرورا ببرشيد وسطات وبنݣرير حتى مراكش. الحساب يبان بسيط: أداء الطريق وفويل، والمشكل الحقيقي هو من يرجع بالسيارة إلى الدار البيضاء.",
      sections: [
        { h: "الطريق", p: "كاتخرج من الدار البيضاء من جهة النواصر، وكتلقى أول محطة أداء قريب. من بعد الطريق مستقيم وشبه خالي من المنعرجات حتى بنݣرير. آخر 30 كلم قبل مراكش فيها أشغال موسمية وأحيانا ضباب في الصباح الباكر في الشتاء، فخفف السرعة. ما كاينش منعرجات جبال فالطريق، الطريق ديال تيزي نتيشكا كاتبدا من مراكش ومن بعد، ماشي هنا." },
        { h: "الأداء والفويل", p: "الأداء ديال سيارة عادية (الفئة 1) من النواصر حتى مراكش پالميري هو 83 درهم حسب شبكة ADM، وإلا خرجت من تامنسورت 84 درهم، ومن تاركة 89 درهم. الفويل ماشي داخل في الثمن، وخاصك تشوف سياسة الفويل في صفحة السيارة: بعض الوكالات كتعطيها عامرة وكتطلبها عامرة." },
        { h: "واش نرجعها في مراكش؟", p: "الإرجاع في مدينة أخرى ماشي قاعدة عامة في المغرب، وكل وكالة عندها شرطها. إلا بغيت تسالي فمراكش، سول الوكالة قبل ما تحجز: واش كتقبل الإرجاع في مراكش، وشحال كتزيد، وواش كاين شي حد كياخد السيارة من تما. ما تعتمدش على وعد شفوي، خليه مكتوب في العقد." },
      ],
      faq: [
        { q: "شحال كتاخد من الدار البيضاء لمراكش بالسيارة؟", a: "حوالي ساعتين و50 دقيقة بلا وقفات على الطريق السيار. زيد عليها 20 إلى 30 دقيقة إلا وقفت للقهوة ولا للراحة." },
        { q: "واش الطريق فيها أداء؟", a: "أيه، الأداء كيتخلص فمحطات على الطريق السيار. من النواصر حتى مراكش پالميري: 83 درهم لسيارة عادية." },
        { q: "شنو خاصني نشوف قبل ما نحجز؟", a: "الضمانة، مبلغ الفرانشيز، سياسة الفويل والكيلومترات، وسن السائق. هادشي كامل مكتوب فصفحة السيارة، والباقي سولو الوكالة." },
      ],
    },
    fr: {
      title: "Louer une voiture de Casablanca à Marrakech",
      intro: "238 km, et l'autoroute A7 sur tout le trajet : Nouaceur, Berrechid, Settat, Ben Guerir, puis Marrakech. Le budget se résume au péage et au carburant ; la vraie question, c'est de savoir si l'agence accepte que la voiture reste à Marrakech.",
      sections: [
        { h: "La route", p: "On sort de Casablanca par Nouaceur, où se trouve la première gare de péage. Ensuite c'est une autoroute rectiligne jusqu'à Ben Guerir, sans col ni lacet. Les 30 derniers kilomètres avant Marrakech connaissent des ralentissements saisonniers et parfois du brouillard tôt le matin en hiver. Le col de Tizi n'Tichka ne concerne pas ce trajet : il commence après Marrakech, sur la route d'Ouarzazate." },
        { h: "Péage et carburant", p: "Pour une voiture de classe 1, la grille ADM donne 83 dirhams de Nouaceur à Marrakech Palmeraie, 84 jusqu'à Tamensourte et 89 jusqu'à Targa. Le carburant n'est pas compris dans le prix de location : la politique de carburant est indiquée sur la page de chaque voiture, et certaines agences la demandent pleine au retour." },
        { h: "Rendre la voiture à Marrakech ?", p: "L'aller simple n'est pas une règle au Maroc : chaque agence fixe ses conditions. Si vous voulez terminer à Marrakech, demandez avant de réserver si l'agence l'accepte, quel supplément s'applique et qui récupère la voiture. Faites-le écrire dans le contrat plutôt que de vous fier à une réponse orale." },
      ],
      faq: [
        { q: "Combien de temps de Casablanca à Marrakech ?", a: "Environ 2 h 50 sans arrêt par l'autoroute. Comptez 20 à 30 minutes de plus avec une pause." },
        { q: "Y a-t-il un péage ?", a: "Oui, payé aux gares successives. De Nouaceur à Marrakech Palmeraie : 83 dirhams pour une voiture de classe 1." },
        { q: "Que vérifier avant de réserver ?", a: "La caution, la franchise, les politiques de carburant et de kilométrage, et l'âge minimum du conducteur. Tout est sur la page de la voiture ; le reste se demande à l'agence." },
      ],
    },
    en: {
      title: "Renting a car from Casablanca to Marrakech",
      intro: "238 km, motorway the whole way: out through Nouaceur, then Berrechid, Settat and Ben Guerir down to Marrakech. The cost is a toll and fuel. The question that actually decides the booking is whether the agency lets the car end its rental in Marrakech.",
      sections: [
        { h: "The drive", p: "You leave Casablanca through Nouaceur, where the first toll station sits. From there the road is straight motorway to Ben Guerir, with no mountain pass. The last 30 km into Marrakech see seasonal traffic and sometimes early-morning fog in winter. Tizi n'Tichka is not on this road: that pass starts after Marrakech, on the way to Ouarzazate." },
        { h: "Toll and fuel", p: "For a class 1 car the ADM grid lists 83 dirhams from Nouaceur to Marrakech Palmeraie, 84 to Tamensourte and 89 to Targa. Fuel is not part of the rental price: each car page shows the fuel policy, and some agencies want the tank back full." },
        { h: "Ending the rental in Marrakech", p: "One-way rental is not a standard in Morocco; each agency sets its own rule. If you want to finish in Marrakech, ask before booking whether the agency accepts it, what it adds, and who collects the car. Get it in the contract rather than relying on a spoken answer." },
      ],
      faq: [
        { q: "How long is Casablanca to Marrakech by car?", a: "About 2 h 50 without stopping on the motorway. Add 20 to 30 minutes for a break." },
        { q: "Is there a toll?", a: "Yes, paid at the toll stations along the way. Nouaceur to Marrakech Palmeraie is 83 dirhams for a class 1 car." },
        { q: "What should I check before booking?", a: "The deposit, the excess, the fuel and mileage policies, and the minimum driver age. All of it is on the car page; anything else, ask the agency." },
      ],
    },
  },
  "casablanca-agadir": {
    facts: {"distance_km": 462, "duration": "5 h 10", "toll_class1_mad": 172, "toll_basis": "Two segments from the ADM grid: Nouaceur → Amskroud 167, plus Échangeur Amskroud → Agadir 5. The grid does not publish a single Casablanca → Agadir fare.", "road": "A7 south past Settat, Ben Guerir and Marrakech, then on toward Chichaoua and down the Amskroud descent to the coast."},
    ar: {
      title: "كراء سيارة من الدار البيضاء إلى أكادير",
      intro: "462 كلم، شي خمس سوايع ونص فالطريق. هادي أطول رحلة فهاد المجموعة، وكتدوز على مراكش، ومعظم الناس كيوقفوا فيها على الأقل مرة. النزلة ديال أمسكرود قبل أكادير هي الجزء اللي خاصك تعقل عليه.",
      sections: [
        { h: "الطريق", p: "من النواصر كتاخد A7 جنوبا: برشيد، سطات، بنݣرير، ومن بعد مراكش. من مراكش كتكمل على شيشاوة ومنها كتبدا النزلة ديال أمسكرود، اللي كتهبط بيك من الجبل حتى لساحل أكادير. النزلة فيها منعرجات وكتكون زحمة فالصيف مع الكاميونات، فما تسرعش، وخاصك الفران فهاد الجزء." },
        { h: "الأداء والفويل", p: "شبكة ADM ما كتعطيش ثمن واحد من الدار البيضاء حتى أكادير. كتعطي القطع: من النواصر حتى أمسكرود 167 درهم، ومن مخرج أمسكرود حتى أكادير 5 دراهم، لسيارة من الفئة 1. يعني المجموع قريب من 172 درهم. زيد الفويل، وخاصك تشوف واش الوكالة كتطلب الخزان عامر عند الإرجاع." },
        { h: "قبل ما تخرج", p: "فهاد المسافة الطويلة، تأكد من الكيلومترات المسموحة فصفحة السيارة: بعض العروض كتحدد عدد الكيلومترات فالنهار. وإلا كانت الرحلة أكثر من يوم، سول الوكالة على الإرجاع فمدينة أخرى، حيت ماشي كل الوكالات كتقبلوه." },
      ],
      faq: [
        { q: "شحال كتاخد من الدار البيضاء لأكادير؟", a: "حوالي 5 سوايع و10 دقايق فالطريق بلا وقفات. بالوقفات، حسب 6 سوايع ولا أكثر." },
        { q: "واش الطريق كاملة أوتوبان؟", a: "الأغلبية أوتوبان. آخر جزء قبل أكادير هو النزلة ديال أمسكرود، وفيها منعرجات وزحمة فالصيف." },
        { q: "شحال الأداء؟", a: "قرابة 172 درهم لسيارة من الفئة 1، محسوبة على قطعتين من شبكة ADM: النواصر-أمسكرود 167 درهم، وأمسكرود-أكادير 5 دراهم." },
      ],
    },
    fr: {
      title: "Louer une voiture de Casablanca à Agadir",
      intro: "462 km et un peu plus de cinq heures de route. C'est le plus long trajet de ce groupe, il passe par Marrakech, et presque tout le monde s'arrête au moins une fois. La descente d'Amskroud, juste avant Agadir, est la partie qui demande de l'attention.",
      sections: [
        { h: "La route", p: "Depuis Nouaceur vous prenez l'A7 vers le sud : Berrechid, Settat, Ben Guerir, puis Marrakech. Après Marrakech, la route continue vers Chichaoua avant la descente d'Amskroud, qui fait perdre de l'altitude jusqu'à la côte. Cette descente a des virages et se charge de camions en été : le frein moteur y sert plus que la vitesse." },
        { h: "Péage et carburant", p: "La grille ADM ne publie pas de tarif unique Casablanca-Agadir, mais les segments : 167 dirhams de Nouaceur à Amskroud, puis 5 dirhams de l'échangeur d'Amskroud à Agadir, pour une voiture de classe 1. Le total tourne donc autour de 172 dirhams. Le carburant s'ajoute, et certaines agences exigent le réservoir plein au retour." },
        { h: "Avant de partir", p: "Sur une distance pareille, regardez le kilométrage autorisé sur la page de la voiture : certaines offres le limitent par jour. Et si la location dure plusieurs jours avec une fin ailleurs qu'à Casablanca, demandez à l'agence si l'aller simple est accepté : ce n'est pas acquis." },
      ],
      faq: [
        { q: "Combien de temps de Casablanca à Agadir ?", a: "Environ 5 h 10 sans arrêt. Avec des pauses, comptez 6 heures ou plus." },
        { q: "Tout le trajet est-il en autoroute ?", a: "La majeure partie. La fin, la descente d'Amskroud, est sinueuse et chargée en été." },
        { q: "Combien coûte le péage ?", a: "Autour de 172 dirhams en classe 1, calculés sur deux segments ADM : Nouaceur-Amskroud 167 dirhams, Amskroud-Agadir 5 dirhams." },
      ],
    },
    en: {
      title: "Renting a car from Casablanca to Agadir",
      intro: "462 km and a little over five hours. It is the longest run in this group, it passes through Marrakech, and almost everyone stops once. The Amskroud descent just before Agadir is the part that needs attention.",
      sections: [
        { h: "The drive", p: "From Nouaceur you take the A7 south: Berrechid, Settat, Ben Guerir, then Marrakech. Past Marrakech the road runs to Chichaoua before the Amskroud descent drops you to the coast. That descent has bends and fills with lorries in summer, so engine braking does more for you than speed." },
        { h: "Toll and fuel", p: "ADM does not publish a single Casablanca-Agadir fare, but it publishes the segments: 167 dirhams from Nouaceur to Amskroud, then 5 dirhams from the Amskroud interchange to Agadir, for a class 1 car. That puts the total near 172 dirhams. Fuel is on top, and some agencies want the tank full at return." },
        { h: "Before you leave", p: "On a distance this long, check the mileage allowance on the car page: some offers cap kilometres per day. And if the rental lasts several days and ends somewhere other than Casablanca, ask the agency whether one-way is accepted; it is not a given." },
      ],
      faq: [
        { q: "How long is Casablanca to Agadir by car?", a: "About 5 h 10 without stopping. With breaks, plan for six hours or more." },
        { q: "Is it motorway all the way?", a: "Most of it. The final stretch, the Amskroud descent, is winding and busy in summer." },
        { q: "What does the toll cost?", a: "Around 172 dirhams in class 1, from two ADM segments: Nouaceur-Amskroud 167 dirhams, Amskroud-Agadir 5 dirhams." },
      ],
    },
  },
  "casablanca-tanger": {
    facts: {"distance_km": 338, "duration": "3 h 50", "toll_class1_mad": null, "toll_basis": "Published segments only: Casablanca → Rabat 25, Kenitra Nord → Tanger Ouest 68 (class 1). The grid does not publish a single Casablanca → Tanger fare, so no total is stated in the copy.", "road": "A1 north: Rabat, Kenitra, Larache, then Tanger. Almost entirely motorway."},
    ar: {
      title: "كراء سيارة من الدار البيضاء إلى طنجة",
      intro: "338 كلم على الطريق السيار A1: الرباط، القنيطرة، العرايش، ومن بعد طنجة. الطريق ساهل، ولكن كاين شي حاجة خاصة بهاد الخط: كتبقى قريب من الساحل، والرطوبة والضباب كيبداو بكري فالصيف.",
      sections: [
        { h: "الطريق", p: "كتخرج من الدار البيضاء على A1، وكتدوز على الرباط والقنيطرة والعرايش. أغلب الطريق أوتوبان، والمخرج ديال طنجة فيه اختيارات: طنجة غرب، طنجة شرق، ولا ميناء طنجة المتوسط. إلا كانت الوكالة كتطلب تسليم فطنجة، تأكد واش المخرج المتفق عليه هو طنجة المدينة ولا الميناء، حيت الفرق كبير فالوقت." },
        { h: "الأداء", p: "شبكة ADM كتعطي القطع ماشي المجموع: من الدار البيضاء حتى الرباط 25 درهم، ومن القنيطرة الشمالية حتى طنجة غرب 68 درهم، لسيارة من الفئة 1. زيد عليهم القطعة اللي بين الرباط والقنيطرة، وهي ما عندناش ثمنها هنا. فالمجموع كيقرب من 100 درهم، ولكن الحساب الدقيق كيبان فالباراج ديال كل محطة." },
        { h: "طنجة ومحيطها", p: "إلا كانت الرحلة عمل ولا بغيتي تدوز على تطوان ولا أصيلة، خاصك تعرف أن الطريق الساحلي ضيق فبعض المقاطع. سول الوكالة على الكيلومترات المسموحة، حيت الزيارة ديال الشمال كتزيد الكيلومترات بسرعة." },
      ],
      faq: [
        { q: "شحال كتاخد من الدار البيضاء لطنجة؟", a: "حوالي 3 سوايع و50 دقيقة على الطريق السيار، بلا وقفات." },
        { q: "شحال الأداء؟", a: "القطع المنشورة عند ADM: 25 درهم من الدار البيضاء للرباط و68 درهم من القنيطرة الشمالية لطنجة غرب، لسيارة من الفئة 1. المجموع الكامل كيتحسب فالباراج." },
        { q: "واش نرجع السيارة فطنجة؟", a: "خاصك تسول الوكالة، حيت الإرجاع فمدينة أخرى كيخضع لشروطها. وإلا قبلات، خليها مكتوبة فالعقد مع الثمن." },
      ],
    },
    fr: {
      title: "Louer une voiture de Casablanca à Tanger",
      intro: "338 km par l'A1 : Rabat, Kénitra, Larache, puis Tanger. L'itinéraire est simple, avec un détail qui compte : la route reste proche de la côte, et la brume y arrive tôt le matin en été.",
      sections: [
        { h: "La route", p: "Vous quittez Casablanca par l'A1 et passez Rabat, Kénitra et Larache. Presque tout est autoroute. À l'arrivée, Tanger a plusieurs sorties : Tanger Ouest, Tanger Est, et le port Tanger Med. Si l'agence exige une restitution à Tanger, vérifiez laquelle des trois est prévue : la différence de trajet n'est pas la même vers la ville ou vers le port." },
        { h: "Le péage", p: "La grille ADM publie les segments, pas le total : 25 dirhams de Casablanca à Rabat, puis 68 dirhams de Kénitra Nord à Tanger Ouest, en classe 1. Entre les deux il y a le tronçon Rabat-Kénitra, dont le tarif n'est pas repris ici. Le total approche la centaine de dirhams, mais c'est la somme des barrières qui fait foi." },
        { h: "Tanger et alentours", p: "Si le séjour mêle travail et détour par Tétouan ou Asilah, sachez que la route côtière se rétrécit par endroits. Demandez aussi le kilométrage autorisé à l'agence : un aller-retour dans le Nord consomme vite le forfait." },
      ],
      faq: [
        { q: "Combien de temps de Casablanca à Tanger ?", a: "Environ 3 h 50 par l'autoroute, sans arrêt." },
        { q: "Combien coûte le péage ?", a: "Les segments ADM publiés : 25 dirhams Casablanca-Rabat et 68 dirhams Kénitra Nord-Tanger Ouest, en classe 1. Le total se règle aux barrières." },
        { q: "Peut-on rendre la voiture à Tanger ?", a: "À demander à l'agence : l'aller simple dépend de ses conditions. Si elle accepte, faites inscrire le supplément dans le contrat." },
      ],
    },
    en: {
      title: "Renting a car from Casablanca to Tangier",
      intro: "338 km on the A1: Rabat, Kenitra, Larache, then Tangier. The route is straightforward, with one detail that matters: it stays close to the coast, where morning fog arrives early in summer.",
      sections: [
        { h: "The drive", p: "You leave Casablanca on the A1 and pass Rabat, Kenitra and Larache. Almost all of it is motorway. Tangier has several exits: Tangier West, Tangier East and Tanger Med port. If the agency wants the car back in Tangier, confirm which one: the last stretch differs between the city and the port." },
        { h: "The toll", p: "ADM publishes the segments rather than a total: 25 dirhams from Casablanca to Rabat, then 68 dirhams from Kenitra Nord to Tangier West, class 1. The Rabat-Kenitra stretch sits between them and is not quoted here. The total lands near a hundred dirhams, but the barriers decide it." },
        { h: "Tangier and around", p: "If the trip mixes work with a detour to Tetouan or Asilah, note that the coastal road narrows in places. Ask the agency for the mileage allowance too: a loop round the north eats it quickly." },
      ],
      faq: [
        { q: "How long is Casablanca to Tangier by car?", a: "About 3 h 50 on the motorway, without stopping." },
        { q: "What does the toll cost?", a: "The published ADM segments: 25 dirhams Casablanca-Rabat and 68 dirhams Kenitra Nord-Tangier West, class 1. The barriers total it." },
        { q: "Can I return the car in Tangier?", a: "Ask the agency: one-way depends on its conditions. If it agrees, get the supplement written into the contract." },
      ],
    },
  },
  "marrakech-agadir": {
    facts: {"distance_km": 252, "duration": "3 h 05", "toll_class1_mad": null, "toll_basis": "The ADM grid lists Échangeur Amskroud → Agadir at 5 dirhams class 1, but no Marrakech → Agadir fare. No total is stated in the copy.", "road": "Out of Marrakech toward Chichaoua, then the Amskroud descent to the coast."},
    ar: {
      title: "كراء سيارة من مراكش إلى أكادير",
      intro: "252 كلم، شي ثلاث سوايع. هادي أقصر رحلة بين المدينتين الكبار فهاد المجموعة، ولكن فيها الجزء الوحيد اللي كيخوف الناس: النزلة ديال أمسكرود.",
      sections: [
        { h: "الطريق", p: "كتخرج من مراكش على طريق شيشاوة. الجزء الأول مستوي وكيدوز بين القرى والزيتون، ومن بعد كتبدا النزلة ديال أمسكرود اللي كتهبط بيك حتى أكادير. فالصيف كتكون فيها كاميونات بزاف، وفالشتاء كتكون الضباب. هاد الجزء خاصو الصبر، ماشي الفران." },
        { h: "الأداء", p: "ما كاينش ثمن منشور من مراكش حتى أكادير فشبكة ADM. اللي منشور هو مخرج أمسكرود حتى أكادير: 5 دراهم لسيارة من الفئة 1. القطعة اللي قبل، من مراكش حتى أمسكرود، كتخلص فالمحطات على الطريق، والثمن كيبان فالباراج." },
        { h: "قبل الحجز", p: "إلا بغيتي تسالي فمراكش ولا فأكادير، سول الوكالة على الإرجاع فمدينة أخرى، حيت ماشي قاعدة. وزيد شوف سياسة الكيلومترات، حيت 252 كلم كايبانو قلال ولكن كيتزادو إلا درتي دوريات فالساحل." },
      ],
      faq: [
        { q: "شحال كتاخد من مراكش لأكادير؟", a: "حوالي 3 سوايع و5 دقايق بلا وقفات." },
        { q: "واش الطريق صعيبة؟", a: "لا، ولكن النزلة ديال أمسكرود فيها منعرجات وزحمة فالصيف، وكتطلب الحذر." },
        { q: "واش كاين أداء؟", a: "كاين على القطع. من مخرج أمسكرود لأكادير 5 دراهم، والباقي كيتخلص فالمحطات." },
      ],
    },
    fr: {
      title: "Louer une voiture de Marrakech à Agadir",
      intro: "252 km, un peu plus de trois heures. C'est le trajet le plus court entre deux grandes villes de ce groupe, et il contient la seule partie qui inquiète : la descente d'Amskroud.",
      sections: [
        { h: "La route", p: "On sort de Marrakech vers Chichaoua. La première partie est plate et traverse les villages et les oliveraies ; ensuite vient la descente d'Amskroud, qui rejoint Agadir. En été elle se remplit de camions, en hiver de brouillard. C'est un passage qui demande de la patience plus que de la vitesse." },
        { h: "Le péage", p: "La grille ADM ne publie pas de tarif Marrakech-Agadir. Ce qui est publié, c'est l'échangeur d'Amskroud vers Agadir : 5 dirhams en classe 1. Le tronçon d'avant, de Marrakech à Amskroud, se paie aux stations, et le montant s'affiche à chaque barrière." },
        { h: "Avant de réserver", p: "Si la location se termine à Marrakech ou à Agadir, demandez à l'agence si l'aller simple est possible : ce n'est pas une règle générale. Regardez aussi le kilométrage autorisé, car 252 km se remplissent vite avec un détour sur la côte." },
      ],
      faq: [
        { q: "Combien de temps de Marrakech à Agadir ?", a: "Environ 3 h 05 sans arrêt." },
        { q: "La route est-elle difficile ?", a: "Non, mais la descente d'Amskroud a des virages et du trafic en été : elle demande de l'attention." },
        { q: "Y a-t-il un péage ?", a: "Oui, par tronçons. L'échangeur d'Amskroud à Agadir coûte 5 dirhams ; le reste se paie aux stations." },
      ],
    },
    en: {
      title: "Renting a car from Marrakech to Agadir",
      intro: "252 km, a little over three hours. It is the shortest run between two big cities in this group, and it holds the one part people worry about: the Amskroud descent.",
      sections: [
        { h: "The drive", p: "You leave Marrakech toward Chichaoua. The first half is flat, running through villages and olive groves; then the Amskroud descent carries you down to Agadir. In summer it fills with lorries, in winter with fog. It rewards patience more than speed." },
        { h: "The toll", p: "ADM publishes no Marrakech-Agadir fare. What it does publish is the Amskroud interchange to Agadir: 5 dirhams, class 1. The stretch before that, Marrakech to Amskroud, is paid at the stations and the amount shows at each barrier." },
        { h: "Before booking", p: "If the rental ends in Marrakech or Agadir, ask the agency whether one-way is possible; it is not a general rule. Check the mileage allowance too, because 252 km disappears quickly with a detour along the coast." },
      ],
      faq: [
        { q: "How long is Marrakech to Agadir by car?", a: "About 3 h 05 without stopping." },
        { q: "Is the road difficult?", a: "No, but the Amskroud descent has bends and summer traffic: it needs attention." },
        { q: "Is there a toll?", a: "Yes, in segments. The Amskroud interchange to Agadir is 5 dirhams; the rest is paid at the stations." },
      ],
    },
  },
  "marrakech-essaouira": {
    facts: {"distance_km": 185, "duration": "2 h 40", "toll_class1_mad": 0, "toll_basis": "This is the R207 national road, not motorway: no toll station on the route.", "road": "R207 west through Chichaoua province, over the plains, with the Atlantic at the end."},
    ar: {
      title: "كراء سيارة من مراكش إلى الصويرة",
      intro: "185 كلم على الطريق الوطنية R207، بلا أي أداء. هادي أسهل خرجة من مراكش، وكتدوز على السهول حتى المحيط، ولكن كاين شي حاجة كيغلطو فيها الناس: كيحسبو الوقت ديال الطريق السيار وهي ماشي طريق سيار.",
      sections: [
        { h: "الطريق", p: "كتخرج من مراكش على R207 غربا، كتدوز على إقليم شيشاوة، والطريق مستوية فأغلبها وفيها مقاطع مزدوجة. كتوصل للصويرة من جهة البر، والمحيط كيبان فآخر الكيلومترات. كاينين مقاطع فيها أشغال، وشفار كيسبقوك بزاف، فما تحاولش تربح الوقت بالسبق." },
        { h: "الأداء والفويل", p: "ما كاينش أداء فهاد الطريق، حيت ماشي طريق سيار. الفويل هو المصروف الوحيد، وخاصك تشوف سياسة الفويل فصفحة السيارة: واش كتاخدها عامرة وكتوليها عامرة ولا لا." },
        { h: "فالصويرة", p: "المدينة القديمة والمرسى فيهم أزقة ضيقة، والباركينغ داخل المدينة صعيب. الأفضل تباركي برا السور وتمشي على رجليك. وإلا كانت الوكالة كتطلب إرجاع السيارة فنفس البلاصة، ما تساليهاش على الإرجاع فمراكش من بعد." },
      ],
      faq: [
        { q: "شحال كتاخد من مراكش للصويرة؟", a: "حوالي ساعتين و40 دقيقة بلا وقفات." },
        { q: "واش كاين أداء فالطريق؟", a: "لا. الطريق الوطنية R207 بلا محطات أداء." },
        { q: "واش يمكن نرجع السيارة فمراكش؟", a: "إلا خديتيها من مراكش ورجعتِيها لمراكش، عادي. إلا بغيتي تسالي فالصويرة، سول الوكالة قبل." },
      ],
    },
    fr: {
      title: "Louer une voiture de Marrakech à Essaouira",
      intro: "185 km par la R207, sans aucun péage. C'est l'escapade la plus simple depuis Marrakech : la route descend les plaines jusqu'à l'Atlantique. L'erreur habituelle est de prévoir le temps d'une autoroute sur une route nationale.",
      sections: [
        { h: "La route", p: "On quitte Marrakech vers l'ouest par la R207, on traverse la province de Chichaoua, et la route est plate sur l'essentiel du trajet, avec des sections à deux voies. L'océan apparaît dans les derniers kilomètres. Il y a des zones de travaux et beaucoup de véhicules lents : doubler pour gagner du temps est le mauvais calcul." },
        { h: "Péage et carburant", p: "Aucun péage : ce n'est pas une autoroute. Le carburant est la seule dépense, et la politique de carburant est indiquée sur la page de la voiture, notamment si l'agence la veut pleine au retour." },
        { h: "À Essaouira", p: "La médina et le port ont des ruelles étroites et le stationnement à l'intérieur est difficile : mieux vaut se garer hors des remparts et finir à pied. Et si l'agence exige un retour au point de départ, prévoyez-le dès la réservation plutôt qu'à l'arrivée." },
      ],
      faq: [
        { q: "Combien de temps de Marrakech à Essaouira ?", a: "Environ 2 h 40 sans arrêt." },
        { q: "Y a-t-il un péage ?", a: "Non. La R207 n'a pas de station de péage." },
        { q: "Peut-on rendre la voiture à Marrakech ?", a: "Si vous l'avez prise à Marrakech, oui. Si vous voulez la laisser à Essaouira, demandez à l'agence avant." },
      ],
    },
    en: {
      title: "Renting a car from Marrakech to Essaouira",
      intro: "185 km on the R207 with no toll at all. It is the easiest escape from Marrakech, running down the plains to the Atlantic. The usual mistake is planning for motorway time on a national road.",
      sections: [
        { h: "The drive", p: "You head west out of Marrakech on the R207 and cross Chichaoua province. The road is flat for most of it, with some dual-carriageway sections. The ocean shows up in the last few kilometres. There are roadworks and plenty of slow vehicles, so overtaking to save time is the wrong trade." },
        { h: "Toll and fuel", p: "No toll: this is not a motorway. Fuel is the only running cost, and the fuel policy is on each car page, including whether the agency wants the tank full at return." },
        { h: "In Essaouira", p: "The medina and the port have narrow lanes and parking inside is hard, so park outside the walls and walk in. And if the agency expects the car back where it started, plan that at booking rather than on arrival." },
      ],
      faq: [
        { q: "How long is Marrakech to Essaouira by car?", a: "About 2 h 40 without stopping." },
        { q: "Is there a toll?", a: "No. The R207 has no toll station." },
        { q: "Can I return the car in Marrakech?", a: "If you picked it up in Marrakech, yes. If you want to leave it in Essaouira, ask the agency first." },
      ],
    },
  },
};

export function ROUTE_PAGECopyFor(slug: string | null | undefined): PageCopy | undefined {
  if (!slug) return undefined;
  return ROUTE_PAGE_COPY[slug];
}
