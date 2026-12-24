import React, { useEffect, useState } from 'react';
import { Bot, X, Send, Car, Building2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useLanguage, type Language } from '@/contexts/LanguageContext';
import { useLocation } from 'wouter';

/**
 * Every string the visitor reads, in the three site languages. The label used
 * to be Arabic on every page in every language.
 */
const COPY: Record<Language, {
  greeting: string;
  askCategory: string;
  askCityCars: string;
  askCityProperties: string;
  askBudget: (city: string) => string;
  offers: (category: string, city: string, budget: string) => string;
  carsLabel: string;
  propertiesLabel: string;
  finalQuestion: string;
}> = {
  ar: {
    greeting: 'سلام! مرحباً بك في ALTUSplace. واش كتقلّب على كراء سيارة أو عقار؟',
    askCategory: 'عافاك واش كتقلّب على سيارة أو عقار باش نقترح عليك العروض المناسبة؟',
    askCityCars: 'اختيار موفق! فإي مدينة بغيتي تكري السيارة؟ (مثال: الدار البيضاء، مراكش، طنجة، الرباط)',
    askCityProperties: 'رائع! فإي مدينة تبحث عن العقار؟ (مثال: الدار البيضاء، مراكش، أكادير)',
    askBudget: (city) => `ممتاز في ${city}! شحال الميزانية اليومية التقريبية ديالك بالدرهم؟`,
    offers: (category, city, budget) => `لقينا ليك عروض مناسبة لـ "${category}" في "${city}" بـ "${budget}". شوف نتائج البحث واختار اللي بغيت.`,
    carsLabel: 'كراء سيارة',
    propertiesLabel: 'كراء عقار',
    finalQuestion: 'واش بغيتي تنتقل لصفحة البحث المتقدم؟ استعمل شريط البحث فوق.',
  },
  fr: {
    greeting: 'Bonjour et bienvenue sur ALTUSplace. Vous cherchez une voiture ou un bien à louer ?',
    askCategory: 'Vous cherchez une voiture ou un bien ? Dites-le moi et je vous propose les offres adaptées.',
    askCityCars: 'Bon choix ! Dans quelle ville souhaitez-vous louer la voiture ? (ex. Casablanca, Marrakech, Tanger, Rabat)',
    askCityProperties: 'Parfait ! Dans quelle ville cherchez-vous le bien ? (ex. Casablanca, Marrakech, Agadir)',
    askBudget: (city) => `Très bien, à ${city} ! Quel est votre budget journalier approximatif en dirhams ?`,
    offers: (category, city, budget) => `Voici des offres pour « ${category} » à ${city} autour de ${budget}. Consultez la recherche pour comparer les annonces disponibles.`,
    carsLabel: 'Louer une voiture',
    propertiesLabel: 'Louer un bien',
    finalQuestion: 'Vous pouvez passer à la recherche avancée avec la barre de recherche en haut de la page.',
  },
  en: {
    greeting: 'Hello and welcome to ALTUSplace. Are you looking for a car or a property to rent?',
    askCategory: 'Are you looking for a car or a property? Tell me and I will suggest suitable offers.',
    askCityCars: 'Good choice! Which city do you want to rent the car in? (e.g. Casablanca, Marrakech, Tangier, Rabat)',
    askCityProperties: 'Great! Which city are you looking in? (e.g. Casablanca, Marrakech, Agadir)',
    askBudget: (city) => `Perfect, ${city}! What is your approximate daily budget in dirhams?`,
    offers: (category, city, budget) => `Here are offers for "${category}" in ${city} around ${budget}. Use search to compare the available listings.`,
    carsLabel: 'Rent a car',
    propertiesLabel: 'Rent a property',
    finalQuestion: 'You can continue with the advanced search using the search bar at the top of the page.',
  },
};

/** Categories are matched on the visitor's words, in all three languages. */
const CAR_WORDS = ['سيارة', 'طوموبيل', 'car', 'voiture', 'véhicule', 'vehicule'];
const PROPERTY_WORDS = ['عقار', 'شقة', 'فيلا', 'appartement', 'maison', 'villa', 'property', 'bien'];

/**
 * Pages built around a form: the floating assistant hides there so it cannot
 * cover a field, a label or a value on a phone.
 */
const FORM_PATHS: RegExp[] = [
  /^\/add-car$/,
  /^\/host(\/|$)/,
  /^\/host-dashboard$/,
  /^\/agency-dashboard$/,
  /^\/dashboard$/,
  /^\/partner(-dashboard|-login)?$/,
  /^\/agency\/(login|register)$/,
  /^\/checkout(\/|$)/,
  /^\/messages\//,
  /^\/become-(agency|partner)(\/|$)/,
];

export default function AIChatWidget() {
  const { t, language } = useLanguage();
  const [location] = useLocation();
  const copy = COPY[language];
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([{ sender: 'ai', text: copy.greeting }]);
  const [inputVal, setInputVal] = useState('');
  const [step, setStep] = useState<'category' | 'city' | 'budget' | 'done'>('category');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedCity, setSelectedCity] = useState('');

  // The home hero's primary call-to-action row sits exactly where the assistant
  // button floats, so at 360px the bubble covered "search" on first paint. The
  // button is how a customer reaches support and must not be removed on phones,
  // so on the home page it appears after a short scroll instead: the first
  // screen stays clean, and everywhere else it is present immediately.
  const isHome = /^\/(fr|en)?\/?$/.test(location);
  const [scrolledPastHero, setScrolledPastHero] = useState(false);
  useEffect(() => {
    if (!isHome) {
      setScrolledPastHero(true);
      return;
    }
    const onScroll = () => setScrolledPastHero(window.scrollY > 120);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [isHome]);
  const showBubble = !isHome || scrolledPastHero;

  // Detail pages render BookingWidget's own fixed mobile CTA bar. A second
  // floating control stacked above it covered page content, so the assistant
  // steps aside there (the same rule BottomNavGate applies to the bottom nav).
  //
  // Form pages get the same treatment. The bubble is anchored to the inline
  // edge, which on a form is the column the fields are in: at 390px it sat on
  // top of the «السعر اليومي» label on `/add-car` (measured 2026-12-24). A page
  // whose whole job is one form does not need a floating assistant over it.
  const path = location.split('?')[0].replace(/\/+$/, '');
  if (/^\/(car|property)\//.test(path)) return null;
  if (FORM_PATHS.some((pattern) => pattern.test(path))) return null;

  const handleSend = (textToSend?: string) => {
    const text = textToSend || inputVal;
    if (!text.trim()) return;

    const userMsg = { sender: 'user', text };
    setMessages(prev => [...prev, userMsg]);
    setInputVal('');

    setTimeout(() => {
      const lower = text.toLowerCase();
      if (step === 'category') {
        if (CAR_WORDS.some((word) => lower.includes(word))) {
          setSelectedCategory(copy.carsLabel);
          setStep('city');
          setMessages(prev => [...prev, { sender: 'ai', text: copy.askCityCars }]);
        } else if (PROPERTY_WORDS.some((word) => lower.includes(word))) {
          setSelectedCategory(copy.propertiesLabel);
          setStep('city');
          setMessages(prev => [...prev, { sender: 'ai', text: copy.askCityProperties }]);
        } else {
          setMessages(prev => [...prev, { sender: 'ai', text: copy.askCategory }]);
        }
      } else if (step === 'city') {
        setSelectedCity(text);
        setStep('budget');
        setMessages(prev => [...prev, { sender: 'ai', text: copy.askBudget(text) }]);
      } else if (step === 'budget') {
        setStep('done');
        setMessages(prev => [...prev, { sender: 'ai', text: copy.offers(selectedCategory, selectedCity, text) }]);
      } else {
        setMessages(prev => [...prev, { sender: 'ai', text: copy.finalQuestion }]);
      }
    }, 600);
  };

  return (
    // On mobile the bottom navigation (z-index 45, ~4.25rem tall plus the
    // safe-area inset) sat on top of this button: at `bottom-6 z-30` the button
    // was inside the nav's box, invisible and untappable. Sit above it and above
    // it in the stack; from `md` up the nav is hidden and the old position is
    // restored.
    // Phone width: the button was a 56px circle sitting 24px from the left
    // edge, which covered the left edge of full-width CTAs that scrolled
    // underneath it (the second /become-partner card's button at 390, the
    // Accept button on the dashboards). Shrinking it to 44px - still the
    // minimum comfortable tap target, with the icon, the ring and the AI badge
    // all kept - and pulling it 8px closer to the edge cuts the incursion into
    // a CTA's left edge from ~40px to ~24px without moving it onto the mobile
    // bottom navigation, which is fixed at z-45 and ends at
    // 4.25rem + safe-area-inset. From `md` up the nav is gone and the original
    // 56px button at `bottom-6` is restored.
    <div className="fixed left-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-[46] md:left-6 md:bottom-6">
      {!isOpen && showBubble && (
        <button
          onClick={() => setIsOpen(true)}
          className="bg-[#1C1C1E] hover:bg-[#1C1C1E]/90 text-white p-3 sm:p-4 rounded-full shadow-2xl flex items-center gap-3 transition-transform hover:scale-105 group border-2 border-accent-clay"
          title={t('assistantTitle')}
          aria-label={t('assistantTitle')}
        >
          <Bot className="w-5 h-5 sm:w-6 sm:h-6 text-accent-warm animate-bounce" />
          <span className="hidden group-hover:inline font-bold text-sm tracking-wide">{t('assistantLabel')}</span>
          <span className="absolute -top-1 -right-1 bg-accent-clay text-bg-base text-[10px] font-black px-1.5 py-0.5 rounded-full">AI</span>
        </button>
      )}

      {isOpen && (
        // Was a fixed `w-[350px] sm:w-[380px]`, which overflowed the viewport at
        // 360px: the panel is `left-6` (24px), so 24 + 350 = 374px and the whole
        // page gained a horizontal scrollbar — the single most common mobile
        // viewport width. `100vw - 3rem` leaves the 24px gutter on both sides
        // (the container is pinned left, so the right edge is what must fit),
        // and `max-w-[350px]` restores the intended width once there is room.
        // `max-h` also replaces the fixed `h-[500px]` so the panel cannot
        // exceed a short landscape viewport.
        <div className="bg-white w-[calc(100vw-3rem)] max-w-[350px] sm:max-w-[380px] h-[500px] max-h-[calc(100dvh-11rem)] md:max-h-[calc(100dvh-5rem)] rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-300">

          {/* Chat Header */}
          <div className="bg-[#1C1C1E] text-white p-4 flex items-center justify-between border-b border-accent-clay/30">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full bg-accent-clay/20 flex items-center justify-center border border-accent-warm">
                <Bot className="w-5 h-5 text-accent-warm" />
              </div>
              <div>
                <h3 className="font-bold text-sm">{t('assistantTitle')}</h3>
                <p className="text-[10px] text-cyan-400 flex items-center gap-1 font-medium">
                  <span className="w-2 h-2 rounded-full bg-cyan-500 animate-pulse"></span> {t('assistantStatus')}
                </p>
              </div>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              aria-label={t('assistantClose')}
              // `p-1` around a 20px icon was a 28x28px target. Rather than
              // sizing the box to 44px — the header is `justify-between` with no
              // gap, so a wider box would sit on top of the title text — the
              // `after` expander grows only the hit area (28 + 8 + 8 = 44px)
              // and paints nothing.
              className="relative text-slate-300 dark:text-[#D6D6DB] hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors after:absolute after:-inset-[8px] after:content-['']"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Messages Area */}
          <div className="flex-1 p-4 overflow-y-auto space-y-3 bg-slate-50/50">
            {messages.map((msg, idx) => (
              <div key={idx} className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[85%] p-3 rounded-2xl text-xs sm:text-sm whitespace-pre-line leading-relaxed ${
                  msg.sender === 'user' ?
                  'bg-[#1C1C1E] text-white rounded-bl-none shadow-sm' :
                  'bg-white text-slate-800 rounded-br-none shadow-sm border border-slate-100 font-medium'
                }`}>
                  {msg.text}
                </div>
              </div>
            ))}
          </div>

          {/* Quick Suggestions based on step */}
          {step === 'category' && (
            <div className="p-2 bg-white border-t border-slate-100 flex gap-2 justify-center">
              <Button size="sm" variant="outline" className="text-xs gap-1 border-accent-clay text-accent-clay hover:bg-accent-clay/10" onClick={() => handleSend(copy.carsLabel)}>
                <Car className="w-3.5 h-3.5" /> {copy.carsLabel}
              </Button>
              <Button size="sm" variant="outline" className="text-xs gap-1 border-accent-clay/30 text-accent-clay dark:text-accent-clay-hover hover:bg-accent-clay-soft" onClick={() => handleSend(copy.propertiesLabel)}>
                <Building2 className="w-3.5 h-3.5" /> {copy.propertiesLabel}
              </Button>
            </div>
          )}

          {/* Input Area */}
          <div className="p-3 bg-white border-t border-slate-100 flex gap-2">
            <Input
              placeholder={t('assistantPlaceholder')}
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSend()}
              className="text-xs sm:text-sm"
            />
            <Button size="icon" onClick={() => handleSend()} aria-label={t('ariaSendMessage')} className="bg-[#1C1C1E] hover:bg-[#1C1C1E]/90 text-white shrink-0">
              <Send className="w-4 h-4" />
            </Button>
          </div>

        </div>
      )}
    </div>
  );
}
