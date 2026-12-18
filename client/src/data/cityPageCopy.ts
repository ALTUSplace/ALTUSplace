/**
 * City landing page copy, three languages, one entry per slug.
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
 * Per-city copy for the /city/<slug> landing pages (batch 1).
 *
 * Generated from the content agent's JSON. Do not hand-edit: a sentence reused
 * across pages with the name swapped is exactly what the copy was written to
 * avoid, and the prerender guard compares pages for identical text. Rules
 * carried from the source: no car price, no market average, no availability
 * promise, and the ADM toll source line stays wherever a toll figure shows.
 */
export const CITY_PAGE_COPY: Record<string, PageCopy> = {
  "casablanca": {
    facts: {"airport": "Mohammed V (CMN)", "airport_km": 31, "airport_time": "32 min", "toll_airport_mad": 7},
    ar: {
      title: "كراء سيارة في الدار البيضاء",
      intro: "الدار البيضاء مدينة كبيرة، والتنقل فيها بالطاكسي ولا بالطرامواي كافي إلا كنت غادي تبقى فالوسط. السيارة كتولي ضرورية إلا كان عندك مواعيد فضواحي بعيدة، ولا بغيتي تخرج منها. والمطار كيبعد على المدينة بحوالي 31 كلم.",
      sections: [
        { h: "فين كتكرى وكيفاش كتتحرك", p: "الوسط التجاري (المعاريف، غوتييه) فيه بزاف من المكاتب والوكالات، والمناطق الصناعية فعين السبع وسيدي معروف قريبة من طريق المطار. المرور فالساعات ديال الصباح والستة ديال العشية فالمعاريف وسيدي معروف كيتعمر بزاف، فحسب وقتك قبل ما تختار موعد الاستلام." },
        { h: "المطار", p: "من مطار محمد الخامس حتى وسط الدار البيضاء حوالي 31 كلم، شي 32 دقيقة فالطريق. الأداء ديال السيارة العادية 7 دراهم حسب شبكة ADM. المحطة ديال القطار كاينة تحت المطار، وإلا كان عندك وقت، القطار كيوصلك لوسط المدينة بلا مشاكل ديال المرور." },
        { h: "الغلطة اللي كيديروها الناس", p: "كيكرو السيارة من المطار وكتوقع ليهم الباركينغ فالفندق وسط المدينة غالي ولا ما كاينش. سول الوكالة على الباركينغ قبل، وإلا اختار سيارة صغيرة حيت الأزقة فالمعاريف ضيقة والباركينغ صعيب." },
      ],
      faq: [
        { q: "واش خاصني سيارة فالدار البيضاء؟", a: "إلا بقيتي فالوسط، الطاكسي والطرامواي كافيين. السيارة كتولي مفيدة إلا بغيتي تخرج للمدن الأخرى ولا للضواحي الصناعية." },
        { q: "شحال من المطار حتى المدينة؟", a: "حوالي 31 كلم، شي 32 دقيقة بلا زحمة. الأداء 7 دراهم لسيارة عادية." },
        { q: "واش نلقى باركينغ؟", a: "فالوسط صعيب، وفنادق بزاف كتخليك تخلص على الباركينغ. سول الوكالة والفندق قبل ما تحجز." },
      ],
    },
    fr: {
      title: "Louer une voiture à Casablanca",
      intro: "Casablanca est une grande ville, et tant qu'on reste dans le centre, le taxi et le tramway suffisent. La voiture devient utile pour les rendez-vous en périphérie ou pour quitter la ville. L'aéroport est à 31 km du centre.",
      sections: [
        { h: "Où louer et comment circuler", p: "Le centre des affaires, autour de Maârif et Gauthier, concentre les bureaux et les agences, et les zones industrielles d'Aïn Sebaâ et Sidi Maârouf sont proches de la route de l'aéroport. Aux heures de pointe du matin et de 18 heures, Maârif et Sidi Maârouf se chargent : choisissez l'heure de prise en charge en conséquence." },
        { h: "L'aéroport", p: "Le centre de Casablanca est à environ 31 km de Mohammed V, soit 32 minutes hors embouteillage. Le péage est de 7 dirhams pour une voiture de classe 1. La gare ferroviaire se trouve sous l'aéroport : sans bagages encombrants, le train évite complètement le trafic." },
        { h: "L'erreur courante", p: "Beaucoup prennent la voiture à l'aéroport puis découvrent que le stationnement de leur hôtel en centre-ville est cher ou inexistant. Demandez à l'agence et à l'hôtel avant de réserver, ou prenez une voiture compacte : les rues de Maârif sont étroites et le stationnement y est difficile." },
      ],
      faq: [
        { q: "Faut-il une voiture à Casablanca ?", a: "Dans le centre, taxi et tramway suffisent. La voiture devient utile pour la périphérie industrielle ou pour rejoindre d'autres villes." },
        { q: "Combien de l'aéroport au centre ?", a: "Environ 31 km, 32 minutes hors embouteillage. Péage : 7 dirhams en classe 1." },
        { q: "Trouve-t-on facilement à se garer ?", a: "Dans le centre, difficilement, et beaucoup d'hôtels font payer le parking. Demandez avant de réserver." },
      ],
    },
    en: {
      title: "Renting a car in Casablanca",
      intro: "Casablanca is a big city, and if you stay central, taxis and the tram cover it. A car earns its keep for meetings on the edge of town or for leaving the city. The airport sits 31 km out.",
      sections: [
        { h: "Where to rent and how to move", p: "The business centre around Maârif and Gauthier holds most offices and agencies, and the industrial zones of Aïn Sebaâ and Sidi Maârouf sit near the airport road. Morning rush and the 6 pm hour load Maârif and Sidi Maârouf badly, so pick your pickup time with that in mind." },
        { h: "The airport", p: "Central Casablanca is about 31 km from Mohammed V, or 32 minutes outside traffic. The toll is 7 dirhams for a class 1 car. The train station is under the terminal: with light luggage it sidesteps the traffic entirely." },
        { h: "The usual mistake", p: "People collect a car at the airport and then find their downtown hotel charges for parking, or has none. Ask the agency and the hotel before you book, or take a small car: Maârif's streets are narrow and parking is tight." },
      ],
      faq: [
        { q: "Do I need a car in Casablanca?", a: "Central, taxis and the tram are enough. A car helps for the industrial outskirts or for reaching other cities." },
        { q: "How far is the airport from the centre?", a: "About 31 km, 32 minutes outside traffic. The toll is 7 dirhams in class 1." },
        { q: "Is parking easy?", a: "Not downtown, and many hotels charge for it. Ask before booking." },
      ],
    },
  },
  "marrakech": {
    facts: {"airport": "Ménara (RAK)", "airport_km": 10, "airport_time": "15 min"},
    ar: {
      title: "كراء سيارة في مراكش",
      intro: "مراكش كتبدا من المدينة القديمة، ولكن اللي كيبغي يستكشف ضواحيها (أوريكة، لوزغيت، إميليل) كيحتاج سيارة. المطار ديال المنارة قريب: 10 كلم غير من الوسط.",
      sections: [
        { h: "المدينة والمدينة القديمة", p: "داخل المدينة القديمة، بزاف من الأزقة ماشي للسيارات، والباركينغ كاين غير برا السور. إلا كان الفندق داخل المدينة القديمة، ما تحاولش تدخل بالسيارة: باركي فالمواقف اللي برا وامشي على رجليك. گليز وحي هيفرناج أسهل بزاف للسيارة." },
        { h: "المطار والضواحي", p: "المطار على 10 كلم من الوسط، شي ربع ساعة. إلا بغيتي تمشي لأوريكة ولا لإميليل، الطريق جبلية ومنعرجة، وخاصك تشوف واش الوكالة كتحدد الكيلومترات فالنهار. الطريق ديال تيزي نتيشكا كاتبدا من مراكش، وهي طويلة وكتطلب نهار كامل." },
        { h: "الغلطة اللي كيديروها الناس", p: "كياخدو سيارة كبيرة باش يمشيو للمدينة القديمة. الحقيقة هي العكس: فمراكش، السيارة الصغيرة كتنفع أكثر، والكبيرة كتبقى واقفة فالباركينغ." },
      ],
      faq: [
        { q: "واش نصيفط السيارة للمطار؟", a: "المطار على 10 كلم من الوسط، حوالي ربع ساعة. إلا كانت الوكالة كتسلم فالمطار، تأكد من المحطة بالضبط (المحطة 1 ولا 2)." },
        { q: "واش ندخل بالسيارة للمدينة القديمة؟", a: "أغلب الأزقة ماشي للسيارات. الأفضل تباركي برا السور وتمشي على رجليك." },
        { q: "واش نقدر نمشي لأوريكة ولا إميليل؟", a: "أيه، ولكن الطريق جبلية. شوف سياسة الكيلومترات فصفحة السيارة قبل." },
      ],
    },
    fr: {
      title: "Louer une voiture à Marrakech",
      intro: "Marrakech se découvre à pied dans la médina, mais une voiture change tout dès qu'on veut sortir vers Ourika, l'Ouzoud ou Imlil. L'aéroport de Ménara est proche : 10 km du centre.",
      sections: [
        { h: "La ville et la médina", p: "Dans la médina, beaucoup de ruelles ne sont pas carrossables et le stationnement se fait hors les murs. Si votre hôtel est dans la médina, n'essayez pas d'y entrer en voiture : garez-vous à l'extérieur et terminez à pied. Guéliz et Hivernage sont beaucoup plus simples pour circuler et se garer." },
        { h: "L'aéroport et les environs", p: "Ménara est à 10 km du centre, un quart d'heure environ. Pour Ourika ou Imlil, la route est sinueuse et monte : vérifiez le kilométrage autorisé sur la page de la voiture. Le col de Tizi n'Tichka part de Marrakech vers Ouarzazate et demande une journée entière, pas une matinée." },
        { h: "L'erreur courante", p: "Prendre une grande voiture pour aller dans la médina. C'est l'inverse qui marche : à Marrakech, une voiture compacte sert plus, et la grande reste au parking." },
      ],
      faq: [
        { q: "L'aéroport est-il loin du centre ?", a: "10 km, environ un quart d'heure. Si l'agence livre à l'aéroport, vérifiez le terminal exact." },
        { q: "Peut-on entrer en voiture dans la médina ?", a: "La plupart des ruelles ne sont pas carrossables. Mieux vaut se garer hors les murs." },
        { q: "Peut-on aller à Ourika ou Imlil ?", a: "Oui, mais la route est de montagne. Regardez le kilométrage autorisé avant de réserver." },
      ],
    },
    en: {
      title: "Renting a car in Marrakech",
      intro: "Marrakech is a walking city inside the medina, but a car changes everything the moment you head for Ourika, Ouzoud or Imlil. Menara airport is close: 10 km from the centre.",
      sections: [
        { h: "The city and the medina", p: "Inside the medina many lanes are not drivable and parking happens outside the walls. If your hotel is in the medina, do not try to drive in: park outside and walk the last stretch. Guéliz and Hivernage are far easier for driving and parking." },
        { h: "The airport and beyond", p: "Menara is 10 km from the centre, about fifteen minutes. For Ourika or Imlil the road climbs and bends, so check the mileage allowance on the car page. Tizi n'Tichka starts at Marrakech on the way to Ouarzazate and takes a full day, not a morning." },
        { h: "The usual mistake", p: "Taking a big car to reach the medina. It works the other way round: in Marrakech a small car earns its keep, and the big one sits in the car park." },
      ],
      faq: [
        { q: "How far is the airport?", a: "10 km from the centre, about fifteen minutes. If the agency delivers at the airport, confirm the terminal." },
        { q: "Can I drive into the medina?", a: "Most lanes are not drivable. Park outside the walls instead." },
        { q: "Can I drive to Ourika or Imlil?", a: "Yes, but it is mountain road. Check the mileage allowance before booking." },
      ],
    },
  },
  "agadir": {
    facts: {"airport": "Al Massira (AGA)", "airport_km": 33, "airport_time": "50 min"},
    ar: {
      title: "كراء سيارة في أكادير",
      intro: "أكادير مدينة الساحل: الكورنيش والمحطة السياحية كيتعشرو على رجليهم، والسيارة كتنفع إلا بغيتي تمشي لتاغازوت، لإمي ودار، ولا للشاطئ ديال ليݣزيرة. المطار ديال المسيرة بعيد شي شوية: 33 كلم.",
      sections: [
        { h: "المدينة والكورنيش", p: "الكورنيش طويل، والتنقل فيه على رجليك ولا بالطاكسي ساهل. الباركينغ فالمحطة السياحية كيكون مزيان فالموسم، ولكن فالصيف كيتعمر. إلا كنت غادي تكثر من الخرجات للساحل، سيارة صغيرة كافية." },
        { h: "المطار والطريق للساحل", p: "من مطار المسيرة حتى وسط أكادير حوالي 33 كلم، شي 50 دقيقة. الطريق لتاغازوت كتدوز على منعرجات وكتقرب من البحر، وفبراير ومارس كتكون رياح قوية على الطريق الساحلي. خد وقتك فهاد المقاطع." },
        { h: "الغلطة اللي كيديروها الناس", p: "كيحسبو أكادير مدينة صغيرة ويمشيو لتارودانت ولا لتيزنيت فنفس النهار. المسافات فسوس طويلة، والرجوع فالليل على طرق بلا ضو كيتطلب حذر." },
      ],
      faq: [
        { q: "شحال من المطار حتى أكادير؟", a: "حوالي 33 كلم، شي 50 دقيقة بالسيارة." },
        { q: "واش السيارة ضرورية فأكادير؟", a: "لالكورنيش لا. كتولي ضرورية إلا بغيتي الشواطئ اللي برا المدينة ولا الجبال." },
        { q: "واش نقدر نمشي لتارودانت فنفس النهار؟", a: "أيه، ولكن المسافة طويلة والرجوع فالليل خاصو حذر." },
      ],
    },
    fr: {
      title: "Louer une voiture à Agadir",
      intro: "Agadir vit sur sa corniche : la station balnéaire se fait à pied, et la voiture devient utile pour Taghazout, Imi Ouaddar ou la plage de Legzira. L'aéroport Al Massira est plus loin qu'on ne croit : 33 km.",
      sections: [
        { h: "La ville et la corniche", p: "La corniche est longue et se parcourt à pied ou en taxi. Le stationnement de la station est correct hors saison mais se remplit en été. Si vous sortez souvent vers la côte, une voiture compacte suffit largement." },
        { h: "L'aéroport et la route de la côte", p: "Al Massira est à environ 33 km du centre d'Agadir, soit 50 minutes. La route de Taghazout comporte des virages et longe la mer, et en février-mars le vent souffle fort sur le littoral : gardez de la marge." },
        { h: "L'erreur courante", p: "Croire qu'Agadir est une petite ville et enchaîner Taroudant ou Tiznit dans la même journée. Les distances dans le Souss sont longues, et le retour de nuit sur des routes peu éclairées demande de l'attention." },
      ],
      faq: [
        { q: "Combien de l'aéroport à Agadir ?", a: "Environ 33 km, 50 minutes en voiture." },
        { q: "Une voiture est-elle utile à Agadir ?", a: "Sur la corniche, non. Elle devient utile pour les plages hors de la ville et pour la montagne." },
        { q: "Peut-on aller à Taroudant dans la journée ?", a: "Oui, mais la distance est longue et le retour de nuit demande de la prudence." },
      ],
    },
    en: {
      title: "Renting a car in Agadir",
      intro: "Agadir lives on its corniche: the resort is walkable, and a car starts to matter for Taghazout, Imi Ouaddar or Legzira beach. Al Massira airport is further out than people expect: 33 km.",
      sections: [
        { h: "The city and the corniche", p: "The corniche is long and works on foot or by taxi. Parking at the resort is fine off-season and fills in summer. If you head for the coast often, a compact car is enough." },
        { h: "The airport and the coastal road", p: "Al Massira is about 33 km from central Agadir, or 50 minutes. The Taghazout road bends and hugs the sea, and in February and March the wind is strong on that coast: leave yourself margin." },
        { h: "The usual mistake", p: "Treating Agadir as a small town and stacking Taroudant or Tiznit into the same day. Distances in the Souss are long, and the drive back at night on unlit roads needs care." },
      ],
      faq: [
        { q: "How far is the airport from Agadir?", a: "About 33 km, 50 minutes by car." },
        { q: "Do I need a car in Agadir?", a: "Not on the corniche. It helps for beaches outside town and for the mountains." },
        { q: "Can I reach Taroudant in a day?", a: "Yes, but it is a long round trip and the night drive back needs care." },
      ],
    },
  },
  "tanger": {
    facts: {"airport": "Ibn Battouta (TNG)", "airport_km": 13, "airport_time": "25 min"},
    ar: {
      title: "كراء سيارة في طنجة",
      intro: "طنجة مدينة على الهضاب: كل حي فيه نزلة ولا طلعة، والمدينة القديمة كتوصل ليها على رجليك. السيارة كتنفع إلا بغيتي تطلع للشمال، لأصيلة ولا لتطوان، ولا للميناء ديال طنجة المتوسط. المطار ديال ابن بطوطة على 13 كلم.",
      sections: [
        { h: "المدينة والمدينة القديمة", p: "الأزقة ديال المدينة القديمة ما كتسواش فيها السيارة، والباركينغ صعيب. إلا كنت فوسط المدينة، خلي السيارة فباركينغ وامشي على رجليك. الطرق اللي كتنزل على الميناء فيها منحدرات قوية، وخاصك الحذر مع الفران." },
        { h: "المطار والميناء", p: "المطار على 13 كلم، شي 25 دقيقة. ميناء طنجة المتوسط بعيد على المدينة، وهو بلاصة أخرى تماما: إلا كانت الوكالة كتسلم ولا كتاخد السيارة من تما، تأكد من البلاصة بالضبط قبل ما تحجز، حيت الطريق كتزيد نص ساعة." },
        { h: "الغلطة اللي كيديروها الناس", p: "كيخلطو بين طنجة المدينة وطنجة المتوسط. هما جوج بلاصات مختالفين، والمسافة بيناتهم كتقلب البرنامج." },
      ],
      faq: [
        { q: "شحال من مطار ابن بطوطة حتى المدينة؟", a: "حوالي 13 كلم، شي 25 دقيقة." },
        { q: "واش طنجة المتوسط قريبة؟", a: "لا، الميناء بعيد على المدينة. حسب نص ساعة على الأقل، وخاصك تتأكد من البلاصة بالضبط مع الوكالة." },
        { q: "واش نقدر نمشي لتطوان ولا لأصيلة؟", a: "أيه، الطريق الساحلية مزيانة ولكن ضيقة فبعض المقاطع." },
      ],
    },
    fr: {
      title: "Louer une voiture à Tanger",
      intro: "Tanger est bâtie sur des collines : chaque quartier descend ou monte, et la médina se parcourt à pied. La voiture sert pour le Nord, Asilah, Tétouan ou le port Tanger Med. L'aéroport Ibn Battouta est à 13 km.",
      sections: [
        { h: "La ville et la médina", p: "Les ruelles de la médina ne se prêtent pas à la voiture et le stationnement y est difficile : garez-vous et finissez à pied. Les rues qui descendent vers le port ont de fortes pentes, ce qui compte pour l'usure des freins et pour la boîte automatique." },
        { h: "L'aéroport et le port", p: "L'aéroport est à 13 km, environ 25 minutes. Le port Tanger Med est un autre lieu, loin de la ville : si l'agence livre ou récupère la voiture là-bas, confirmez le point exact avant de réserver, car cela ajoute au moins une demi-heure de route." },
        { h: "L'erreur courante", p: "Confondre Tanger ville et Tanger Med. Ce sont deux endroits distincts, et la distance entre les deux désorganise un programme serré." },
      ],
      faq: [
        { q: "Combien de l'aéroport au centre ?", a: "Environ 13 km, 25 minutes." },
        { q: "Tanger Med est-il proche ?", a: "Non, le port est loin de la ville. Comptez au moins une demi-heure, et confirmez le point exact avec l'agence." },
        { q: "Peut-on aller à Tétouan ou Asilah ?", a: "Oui, la route côtière est bonne mais se rétrécit par endroits." },
      ],
    },
    en: {
      title: "Renting a car in Tangier",
      intro: "Tangier is built on hills: every neighbourhood climbs or drops, and the medina is walked. A car is for the north, Asilah, Tetouan or Tanger Med port. Ibn Battouta airport is 13 km away.",
      sections: [
        { h: "The city and the medina", p: "The medina's lanes are no place for a car and parking is hard, so park and walk in. The streets dropping to the port are steep, which matters for brakes and for an automatic gearbox." },
        { h: "The airport and the port", p: "The airport is 13 km out, about 25 minutes. Tanger Med port is a different place entirely: if the agency delivers or collects there, confirm the exact point before booking, because it adds at least half an hour of driving." },
        { h: "The usual mistake", p: "Mixing up Tangier city and Tanger Med. They are two separate places, and the distance between them wrecks a tight schedule." },
      ],
      faq: [
        { q: "How far is the airport?", a: "About 13 km, 25 minutes." },
        { q: "Is Tanger Med close?", a: "No, the port is well outside the city. Allow at least half an hour and confirm the exact point with the agency." },
        { q: "Can I drive to Tetouan or Asilah?", a: "Yes, the coastal road is good but narrows in places." },
      ],
    },
  },
  "mohammed-v-airport-car-rental": {
    facts: {"airport": "Mohammed V (CMN)", "to_casablanca_km": 31, "to_casablanca_time": "32 min", "toll_mad": 7, "terminals": "Terminal 1 and Terminal 2"},
    ar: {
      title: "كراء سيارة في مطار محمد الخامس",
      intro: "مطار محمد الخامس فيه محطتين، 1 و2، والوكالات كيكونو فيهم بجوج. القرار الأول اللي خاصك تخده هو: واش تاخد السيارة من المطار ولا من المدينة؟ من المطار حتى وسط الدار البيضاء 31 كلم والأداء 7 دراهم.",
      sections: [
        { h: "المحطة 1 ولا المحطة 2", p: "الرحلات الدولية كتوصل غالبا للمحطة 1، والاقتصادية كتكون فالمحطة 2. المسافة بيناتهم قصيرة ولكن كتاخد وقت إلا كنت مجهد. تأكد مع الوكالة فأنه محطة غادي تسلم، حيت ماشي كل الوكالات عندها كونطوار فبجوج." },
        { h: "من المطار للمدينة", p: "31 كلم حتى الوسط، شي 32 دقيقة بلا زحمة، والأداء 7 دراهم لسيارة عادية. المحطة ديال القطار كاينة تحت المطار، وكتوصلك لوسط المدينة بلا مشاكل ديال الطريق. إلا كان الفندق فالوسط والباركينغ غالي، القطار أحسن اختيار." },
        { h: "قبل ما تسافر", p: "إلا وصلت فالليل، تأكد واش الوكالة كتسلم 24 ساعة على 24. بعض الوكالات كتسالي فساعة معينة، وإلا كان فمطار كبير كيكون فيها مكتب كيسالي متأخر، ولكن ماشي قاعدة." },
      ],
      faq: [
        { q: "شحال من المطار للدار البيضاء؟", a: "حوالي 31 كلم، 32 دقيقة، والأداء 7 دراهم لسيارة من الفئة 1." },
        { q: "واش كاين تران من المطار؟", a: "أيه، المحطة تحت المطار وكتوصلك لوسط المدينة." },
        { q: "شنو خاصني نسول الوكالة؟", a: "المحطة بالضبط، ساعات العمل، وواش التسليم ممكن فالليل." },
      ],
    },
    fr: {
      title: "Louer une voiture à l'aéroport Mohammed V",
      intro: "L'aéroport Mohammed V a deux terminaux, 1 et 2, et les agences se répartissent entre les deux. La première décision à prendre est donc simple : prendre la voiture à l'aéroport ou en ville. Le centre de Casablanca est à 31 km, avec 7 dirhams de péage.",
      sections: [
        { h: "Terminal 1 ou terminal 2", p: "Les vols internationaux arrivent surtout au terminal 1, les vols low cost plutôt au terminal 2. La distance entre les deux est courte mais prend du temps avec des bagages. Demandez à l'agence à quel terminal elle livre : toutes n'ont pas de comptoir dans les deux." },
        { h: "De l'aéroport à la ville", p: "31 km jusqu'au centre, environ 32 minutes hors embouteillage, et 7 dirhams de péage en classe 1. La gare se trouve sous l'aéroport et rejoint le centre sans trafic : si votre hôtel est central et le parking payant, le train est souvent le meilleur choix." },
        { h: "Avant de partir", p: "Si vous atterrissez de nuit, vérifiez que l'agence livre 24 heures sur 24. Certaines ferment à une heure fixe ; d'autres tiennent un comptoir tard à l'aéroport, mais ce n'est pas une règle." },
      ],
      faq: [
        { q: "Combien de l'aéroport à Casablanca ?", a: "Environ 31 km, 32 minutes, et 7 dirhams de péage en classe 1." },
        { q: "Y a-t-il un train depuis l'aéroport ?", a: "Oui, la gare est sous l'aéroport et dessert le centre-ville." },
        { q: "Que demander à l'agence ?", a: "Le terminal exact, les horaires, et si la livraison de nuit est possible." },
      ],
    },
    en: {
      title: "Renting a car at Mohammed V airport",
      intro: "Mohammed V has two terminals, 1 and 2, and the agencies are split between them. So the first decision is simple: collect the car at the airport or in the city. Central Casablanca is 31 km away, with a 7 dirham toll.",
      sections: [
        { h: "Terminal 1 or terminal 2", p: "International flights mostly land at terminal 1, low-cost flights more often at terminal 2. The distance between them is short but slow with luggage. Ask the agency which terminal it delivers to: not all of them have a desk in both." },
        { h: "From the airport to the city", p: "31 km to the centre, about 32 minutes outside traffic, and 7 dirhams of toll in class 1. The train station sits under the airport and reaches the centre with no traffic at all: if your hotel is central and parking is paid, the train often wins." },
        { h: "Before you fly", p: "If you land at night, check that the agency delivers around the clock. Some close at a fixed hour; others keep a late desk at the airport, but it is not a rule." },
      ],
      faq: [
        { q: "How far is the airport from Casablanca?", a: "About 31 km, 32 minutes, and 7 dirhams of toll in class 1." },
        { q: "Is there a train from the airport?", a: "Yes, the station is under the terminal and runs to the city centre." },
        { q: "What should I ask the agency?", a: "The exact terminal, the opening hours, and whether night delivery is possible." },
      ],
    },
  },
  "deroua": {
    facts: {"airport": "Mohammed V (CMN)", "airport_km": 9, "airport_time": "17 min"},
    ar: {
      title: "كراء سيارة في الدروة",
      intro: "الدروة بلاصة صغيرة قريبة من مطار محمد الخامس: 9 كلم غير، شي 17 دقيقة. هاد القرب هو اللي كيخلي الوكالات اللي هنا خدامين مع المسافرين، ماشي مع السياح اللي كيبقاو أسبوع.",
      sections: [
        { h: "علاش الدروة", p: "الدروة ماشي مدينة سياحية، هي بلاصة سكنية وعمرانية قريبة من المطار والمنطقة الصناعية. اللي كيكري هنا كيكون غالبا مسافر كيوصل ولا كيمشي، ولا شي حد كيخدم فالمنطقة. إلا كنت غادي تبقى أيام وتدور على المدن، الدار البيضاء قريبة." },
        { h: "الطريق", p: "من الدروة للمطار 9 كلم، ومنها للدار البيضاء شي 25 كلم على الطريق السيار. محطة الأداء ديال النواصر قريبة، والطريق واضح. إلا كانت الوكالة كتسلم فالمطار، حسب الوقت ديال الزحمة فالصباح." },
        { h: "الغلطة اللي كيديروها الناس", p: "كيحسبو الدروة حي من الدار البيضاء. هي بلاصة مستقلة، والطاكسي بيناتهم كيتكلف. إلا كان عندك موعد فالدار البيضاء، حسب الطريق." },
      ],
      faq: [
        { q: "شحال من الدروة للمطار؟", a: "حوالي 9 كلم، شي 17 دقيقة." },
        { q: "واش الدروة قريبة من الدار البيضاء؟", a: "حوالي 25 كلم، ولكنها بلاصة مستقلة ماشي حي." },
        { q: "واش نلقى وكالات فالدروة؟", a: "كاينة وكالات محلية كتخدم مع المطار والمنطقة الصناعية. شوف العروض المتوفرة فالصفحة ديال المدينة." },
      ],
    },
    fr: {
      title: "Louer une voiture à Deroua",
      intro: "Deroua est une petite commune collée à l'aéroport Mohammed V : 9 km, un quart d'heure environ. Cette proximité explique pourquoi les agences d'ici travaillent surtout avec des voyageurs, pas avec des touristes installés pour une semaine.",
      sections: [
        { h: "Pourquoi Deroua", p: "Deroua n'est pas une ville touristique : c'est une commune résidentielle et industrielle à côté de l'aéroport. On y loue surtout pour un départ ou une arrivée, ou pour aller travailler dans la zone. Pour rayonner plusieurs jours, Casablanca reste la base naturelle." },
        { h: "La route", p: "9 km jusqu'à l'aéroport, et environ 25 km jusqu'à Casablanca par l'autoroute. La gare de péage de Nouaceur est proche et l'itinéraire est simple. Si l'agence livre à l'aéroport, tenez compte des bouchons du matin sur l'axe." },
        { h: "L'erreur courante", p: "Croire que Deroua est un quartier de Casablanca. C'est une commune séparée, et le taxi entre les deux se paie. Si vous avez un rendez-vous en ville, prévoyez le trajet." },
      ],
      faq: [
        { q: "Combien de Deroua à l'aéroport ?", a: "Environ 9 km, 17 minutes." },
        { q: "Deroua est-elle proche de Casablanca ?", a: "Environ 25 km, mais c'est une commune à part, pas un quartier." },
        { q: "Y a-t-il des agences à Deroua ?", a: "Des agences locales y travaillent avec l'aéroport et la zone industrielle. Voir les offres de la ville sur la page de recherche." },
      ],
    },
    en: {
      title: "Renting a car in Deroua",
      intro: "Deroua is a small town pressed against Mohammed V airport: 9 km, about seventeen minutes. That proximity is why the agencies here work mostly with travellers passing through, not with tourists staying a week.",
      sections: [
        { h: "Why Deroua", p: "Deroua is not a tourist town: it is a residential and industrial commune next to the airport. People rent here for an arrival or a departure, or to reach the industrial zone. To tour for several days, Casablanca remains the natural base." },
        { h: "The road", p: "9 km to the airport, and about 25 km to Casablanca by motorway. The Nouaceur toll station is close and the route is simple. If the agency delivers at the airport, allow for morning traffic on that axis." },
        { h: "The usual mistake", p: "Assuming Deroua is a district of Casablanca. It is a separate commune, and the taxi between them costs money. If you have an appointment in the city, plan the trip." },
      ],
      faq: [
        { q: "How far is Deroua from the airport?", a: "About 9 km, 17 minutes." },
        { q: "Is Deroua close to Casablanca?", a: "About 25 km, but it is a separate commune, not a district." },
        { q: "Are there agencies in Deroua?", a: "Local agencies work with the airport and the industrial zone. Check the city's offers on the search page." },
      ],
    },
  },
  "nouaceur": {
    facts: {"airport": "Mohammed V (CMN)", "airport_km": 3, "airport_time": "7 min"},
    ar: {
      title: "كراء سيارة في النواصر",
      intro: "النواصر هي أقرب بلاصة للمطار: 3 كلم غير، شي 7 دقايق. الوكالات اللي هنا كتخدم مع المطار، وبزاف منها عندها كونطوار فالمحطة 1 والمحطة 2.",
      sections: [
        { h: "علاش النواصر", p: "النواصر إقليم فيه المطار والمنطقة الصناعية، والوكالات كتستافد من القرب. إلا كنت كتوصل ولا كتمشي، هادي البلاصة اللي كتوفر عليك الطريق. إلا بغيتي تبقى، الدار البيضاء على 30 كلم." },
        { h: "الطريق والأداء", p: "من النواصر للمطار 3 كلم. محطة الأداء ديال النواصر هي اللي كتخلص فيها إلا خديتي الطريق السيار، والأداء من النواصر لمراكش پالميري 83 درهم لسيارة عادية. الطريق للدار البيضاء ساهل برا ساعات الزحمة." },
        { h: "الغلطة اللي كيديروها الناس", p: "كيحجزو فندق فالنواصر باش يكونو قريبين من المطار، ومن بعد كيلقاو راسهم بعيدين على المدينة. إلا كان برنامجك فالدار البيضاء، سكن فالمدينة وخد الطريق." },
      ],
      faq: [
        { q: "شحال من النواصر للمطار؟", a: "حوالي 3 كلم، شي 7 دقايق." },
        { q: "واش الوكالات كاينة فالمطار؟", a: "بزاف من وكالات النواصر عندها كونطوار فالمحطات، ولكن تأكد من المحطة بالضبط." },
        { q: "شحال من النواصر لمراكش؟", a: "الأداء من النواصر لمراكش پالميري 83 درهم لسيارة عادية، والمسافة كاملة كتزيد على 200 كلم." },
      ],
    },
    fr: {
      title: "Louer une voiture à Nouaceur",
      intro: "Nouaceur est la commune la plus proche de l'aéroport : 3 km, sept minutes. Les agences y travaillent avec le trafic aérien, et plusieurs tiennent un comptoir aux terminaux 1 et 2.",
      sections: [
        { h: "Pourquoi Nouaceur", p: "Nouaceur abrite l'aéroport et la zone industrielle, et les agences vivent de cette proximité. Pour une arrivée ou un départ, c'est l'endroit qui supprime le trajet. Pour séjourner, Casablanca est à une trentaine de kilomètres." },
        { h: "La route et le péage", p: "3 km jusqu'à l'aéroport. La gare de péage de Nouaceur est celle qu'on franchit en prenant l'autoroute, et le tarif Nouaceur-Marrakech Palmeraie est de 83 dirhams en classe 1. Vers Casablanca, la route est simple hors heures de pointe." },
        { h: "L'erreur courante", p: "Réserver un hôtel à Nouaceur pour être près de l'aéroport, puis se retrouver loin de tout. Si votre programme est à Casablanca, logez en ville et faites la route." },
      ],
      faq: [
        { q: "Combien de Nouaceur à l'aéroport ?", a: "Environ 3 km, 7 minutes." },
        { q: "Les agences sont-elles dans l'aéroport ?", a: "Plusieurs agences de Nouaceur tiennent un comptoir aux terminaux, mais confirmez lequel." },
        { q: "Combien de Nouaceur à Marrakech ?", a: "Le péage Nouaceur-Marrakech Palmeraie est de 83 dirhams en classe 1, et la distance dépasse 200 km." },
      ],
    },
    en: {
      title: "Renting a car in Nouaceur",
      intro: "Nouaceur is the commune closest to the airport: 3 km, seven minutes. Its agencies live off air traffic, and several keep a desk in terminals 1 and 2.",
      sections: [
        { h: "Why Nouaceur", p: "Nouaceur holds the airport and the industrial zone, and the agencies exist because of that proximity. For an arrival or a departure it removes the drive entirely. To stay a while, Casablanca is about thirty kilometres away." },
        { h: "The road and the toll", p: "3 km to the airport. The Nouaceur barrier is the one you cross joining the motorway, and Nouaceur to Marrakech Palmeraie is 83 dirhams in class 1. Toward Casablanca the road is simple outside peak hours." },
        { h: "The usual mistake", p: "Booking a hotel in Nouaceur to be near the airport and ending up far from everything. If your plans are in Casablanca, stay in the city and make the drive." },
      ],
      faq: [
        { q: "How far is Nouaceur from the airport?", a: "About 3 km, 7 minutes." },
        { q: "Are the agencies inside the airport?", a: "Several Nouaceur agencies keep a desk at the terminals, but confirm which one." },
        { q: "How far is Nouaceur from Marrakech?", a: "The Nouaceur-Marrakech Palmeraie toll is 83 dirhams in class 1, and the distance is over 200 km." },
      ],
    },
  },
  "berrechid": {
    facts: {"airport": "Mohammed V (CMN)", "airport_km": 19, "airport_time": "25 min"},
    ar: {
      title: "كراء سيارة في برشيد",
      intro: "برشيد مدينة على الطريق السيار جنوب الدار البيضاء، وفيها محطة أداء مهمة. المطار على 19 كلم، والدار البيضاء على شي 35 كلم. اللي كيكري هنا كيكون غالبا كيمشي جنوبا ولا كيخدم فالمنطقة الصناعية.",
      sections: [
        { h: "برشيد والمنطقة", p: "برشيد مركز صناعي وفلاحي، ماشي بلاصة سياحية. الوكالات هنا كتخدم مع الشركات والمسافرين اللي كيمشيو على سطات ومراكش. إلا كنت غادي تمشي جنوبا، هادي بلاصة مزيانة تبدا منها بلا ما تدخل للدار البيضاء." },
        { h: "الطريق", p: "من برشيد للمطار 19 كلم، شي 25 دقيقة. الطريق السيار كيدوز من برشيد، ومحطة الأداء ديال برشيد جنوب كتخدم اللي كيمشيو لسطات ومراكش. الأداء من برشيد جنوب حتى مراكش پالميري 72 درهم لسيارة عادية." },
        { h: "الغلطة اللي كيديروها الناس", p: "كيدخلو للدار البيضاء باش ياخدو السيارة ومن بعد كيرجعو جنوب. إلا كان برنامجك جنوبا، خد السيارة من برشيد ولا من النواصر، وربح الوقت." },
      ],
      faq: [
        { q: "شحال من برشيد للمطار؟", a: "حوالي 19 كلم، شي 25 دقيقة." },
        { q: "شحال الأداء من برشيد لمراكش؟", a: "72 درهم من برشيد جنوب حتى مراكش پالميري، لسيارة من الفئة 1." },
        { q: "واش برشيد مناسبة للسكن؟", a: "إلا كان برنامجك جنوبا ولا فالمنطقة الصناعية، أيه. إلا كان سياحي فالدار البيضاء، سكن فالمدينة." },
      ],
    },
    fr: {
      title: "Louer une voiture à Berrechid",
      intro: "Berrechid est une ville posée sur l'autoroute au sud de Casablanca, avec une gare de péage importante. L'aéroport est à 19 km, Casablanca à une trentaine. On y loue surtout pour partir vers le sud ou pour la zone industrielle.",
      sections: [
        { h: "Berrechid et sa région", p: "Berrechid est un centre industriel et agricole, pas une ville touristique. Les agences travaillent avec les entreprises et les voyageurs qui filent vers Settat et Marrakech. Pour un programme au sud, c'est un bon point de départ qui évite Casablanca." },
        { h: "La route", p: "19 km jusqu'à l'aéroport, environ 25 minutes. L'autoroute traverse Berrechid, et la gare de Berrechid Sud sert ceux qui descendent vers Settat et Marrakech. Le tarif Berrechid Sud-Marrakech Palmeraie est de 72 dirhams en classe 1." },
        { h: "L'erreur courante", p: "Descendre à Casablanca pour prendre la voiture, puis remonter vers le sud. Si le programme est au sud, prenez la voiture à Berrechid ou à Nouaceur et gagnez le trajet." },
      ],
      faq: [
        { q: "Combien de Berrechid à l'aéroport ?", a: "Environ 19 km, 25 minutes." },
        { q: "Combien de péage jusqu'à Marrakech ?", a: "72 dirhams de Berrechid Sud à Marrakech Palmeraie, en classe 1." },
        { q: "Berrechid convient-il pour loger ?", a: "Si le programme est au sud ou dans la zone industrielle, oui. Pour du tourisme à Casablanca, mieux vaut loger en ville." },
      ],
    },
    en: {
      title: "Renting a car in Berrechid",
      intro: "Berrechid sits on the motorway south of Casablanca, with a major toll station of its own. The airport is 19 km away and Casablanca about thirty. People rent here to head south or to reach the industrial zone.",
      sections: [
        { h: "Berrechid and its region", p: "Berrechid is an industrial and farming centre, not a tourist town. Its agencies work with companies and with travellers heading for Settat and Marrakech. For a southern itinerary it is a good starting point that skips Casablanca entirely." },
        { h: "The road", p: "19 km to the airport, about 25 minutes. The motorway runs through Berrechid, and the Berrechid Sud barrier serves traffic going down to Settat and Marrakech. Berrechid Sud to Marrakech Palmeraie is 72 dirhams in class 1." },
        { h: "The usual mistake", p: "Going into Casablanca to collect the car and then driving back south. If the plan is south, take the car in Berrechid or Nouaceur and save the trip." },
      ],
      faq: [
        { q: "How far is Berrechid from the airport?", a: "About 19 km, 25 minutes." },
        { q: "What is the toll to Marrakech?", a: "72 dirhams from Berrechid Sud to Marrakech Palmeraie, class 1." },
        { q: "Is Berrechid a good base?", a: "For a southern itinerary or the industrial zone, yes. For tourism in Casablanca, stay in the city." },
      ],
    },
  },
};

export function CITY_PAGECopyFor(slug: string | null | undefined): PageCopy | undefined {
  if (!slug) return undefined;
  return CITY_PAGE_COPY[slug];
}
