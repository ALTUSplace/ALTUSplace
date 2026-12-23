import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { SlidersHorizontal, MapPin, Car, Check } from 'lucide-react';
import { toast } from 'sonner';
import { MOROCCAN_CITIES, cityLabel } from '@/data/moroccoCities';
import { useLanguage } from '@/contexts/LanguageContext';
import { formatMad } from '@/lib/format';

/**
 * Mobile filter sheet.
 *
 * The values it hands back stay Arabic — a city is stored and matched by its
 * canonical Arabic name, and the category chips are the Arabic catalogue labels
 * the search endpoint compares against. Only the visible labels follow the
 * interface language, so a French or English visitor never reads Arabic here.
 */
const ALL_CITIES = 'الكل';

/** Category chip: the Arabic value stays the filter, the key drives the label. */
const CATEGORY_CHIPS: { value: string; labelKey: string }[] = [
  { value: 'الكل', labelKey: 'filterAll' },
  { value: 'سيارات فاخرة', labelKey: 'categoryLuxuryCars' },
  { value: 'سيارات اقتصادية', labelKey: 'categoryEconomyCars' },
  { value: 'شقق مفروشة', labelKey: 'categoryFurnishedApartments' },
  { value: 'فلل', labelKey: 'categoryVillas' },
];

export default function FilterBottomSheet({ onApplyFilters }: { onApplyFilters?: (filters: any) => void }) {
  const { t, language, direction } = useLanguage();
  const [selectedCity, setSelectedCity] = useState(ALL_CITIES);
  const [selectedCategory, setSelectedCategory] = useState(ALL_CITIES);
  const [maxPrice, setMaxPrice] = useState(2000);
  const [isOpen, setIsOpen] = useState(false);

  const cities: string[] = [ALL_CITIES, ...MOROCCAN_CITIES];

  const handleApply = () => {
    if (onApplyFilters) {
      onApplyFilters({ city: selectedCity, category: selectedCategory, maxPrice });
    }
    setIsOpen(false);
    toast.success(t('filterApplied'));
  };

  return (
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
      <SheetTrigger asChild>
        <Button variant="outline" className="gap-2 font-semibold shadow-sm rounded-xl py-6 px-4">
          <SlidersHorizontal className="w-4 h-4 text-primary" /> {t('filterSheetTitle')}
        </Button>
      </SheetTrigger>
      <SheetContent side="bottom" className="rounded-t-3xl max-h-[85vh] overflow-y-auto px-6 py-6" dir={direction}>
        <SheetHeader className="text-end pb-4 border-b border-border">
          <SheetTitle className="text-xl font-bold flex items-center gap-2">
            <SlidersHorizontal className="w-5 h-5 text-primary" /> {t('filterOptionsTitle')}
          </SheetTitle>
        </SheetHeader>

        <div className="space-y-6 py-6">
          {/* Cities */}
          <div className="space-y-3">
            <label className="text-sm font-semibold flex items-center gap-2 text-foreground">
              <MapPin className="w-4 h-4 text-primary" /> {t('filterCity')}
            </label>
            <div className="flex flex-wrap gap-2">
              {cities.map((city) => (
                <button
                  key={city}
                  onClick={() => setSelectedCity(city)}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
                    selectedCity === city
                      ? 'bg-primary text-primary-foreground shadow-md'
                      : 'bg-muted/60 text-muted-foreground hover:bg-muted'
                  }`}
                >
                  {city === ALL_CITIES ? t('filterAll') : cityLabel(city, language)}
                </button>
              ))}
            </div>
          </div>

          {/* Categories */}
          <div className="space-y-3">
            <label className="text-sm font-semibold flex items-center gap-2 text-foreground">
              <Car className="w-4 h-4 text-primary" /> {t('filterCategory')}
            </label>
            <div className="flex flex-wrap gap-2">
              {CATEGORY_CHIPS.map((chip) => (
                <button
                  key={chip.value}
                  onClick={() => setSelectedCategory(chip.value)}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
                    selectedCategory === chip.value
                      ? 'bg-primary text-primary-foreground shadow-md'
                      : 'bg-muted/60 text-muted-foreground hover:bg-muted'
                  }`}
                >
                  {t(chip.labelKey)}
                </button>
              ))}
            </div>
          </div>

          {/* Price Range */}
          <div className="space-y-3">
            <div className="flex justify-between items-center text-sm font-semibold">
              <span>{t('filterMaxDailyPrice')}</span>
              <span className="text-primary font-bold">
                {/* One money formatter: a dot between thousands, the word per
                    language. This read "4,000 MAD" on an English page. */}
                {formatMad(maxPrice, language)} {t('unitPerDay')}
              </span>
            </div>
            <input
              type="range"
              min="200"
              max="5000"
              step="100"
              value={maxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
              className="w-full accent-primary cursor-pointer"
            />
          </div>

          <div className="pt-4 flex gap-3">
            <Button className="w-full py-6 font-bold text-base shadow-md gap-2" onClick={handleApply}>
              <Check className="w-4 h-4" /> {t('filterApply')}
            </Button>
            <Button
              variant="outline"
              className="py-6 font-semibold"
              onClick={() => {
                setSelectedCity(ALL_CITIES);
                setSelectedCategory(ALL_CITIES);
                setMaxPrice(2000);
              }}
            >
              {t('filterReset')}
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
