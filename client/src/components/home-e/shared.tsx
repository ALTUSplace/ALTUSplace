import { formatMad } from "@/lib/format";
import { useState } from 'react';
import { useLocation } from 'wouter';
import { trpc } from '@/lib/trpc';
import { cityLabelFr } from '@/data/moroccoCities';

/**
 * Shared pieces for the three Direction E studies (`?hero=e1|e2|e3`).
 *
 * Design-only lab pages: real catalogue data through the existing tRPC query,
 * existing tokens only, no new API. Listings without a photograph are dropped
 * from every collection because a listing without a photo no longer appears on
 * the site; the empty states of the grid are designed instead.
 */

export type Listing = {
  id: number | string;
  title?: string | null;
  titleFr?: string | null;
  city?: string | null;
  category?: string | null;
  image?: string | null;
  images?: string[] | null;
  pricePerDay?: number | null;
  pricePerUnit?: number | null;
  depositAmount?: number | null;
  ownerName?: string | null;
  isDemo?: boolean | null;
  providerVerified?: boolean | null;
  year?: number | null;
  seats?: number | null;
  transmission?: string | null;
  rooms?: number | null;
  area?: number | null;
};

export const photoOf = (l: Listing): string | null => l.images?.[0] || l.image || null;
export const priceOf = (l: Listing): number | null => l.pricePerDay ?? l.pricePerUnit ?? null;
export const isPropertyOf = (l: Listing): boolean =>
  /prop|immob|estate/i.test(String(l.category ?? ''));

export function cityText(city: string | null | undefined, isFr: boolean): string {
  if (!city) return '';
  return isFr ? cityLabelFr(city) : city;
}

export function titleOf(l: Listing, isFr: boolean): string {
  const property = isPropertyOf(l);
  if (isFr) {
    // Never print an Arabic listing title on the French page.
    return l.titleFr || (property ? 'Logement en location' : 'Véhicule de location');
  }
  return l.title || (property ? 'دار للكراء' : 'سيارة للكراء');
}

export function specOf(l: Listing, isFr: boolean): string {
  if (isPropertyOf(l)) {
    return [
      l.rooms ? `${l.rooms} ${isFr ? 'pièces' : 'غرف'}` : null,
      l.area ? `${l.area} m²` : null,
    ]
      .filter(Boolean)
      .join(' · ');
  }
  // Year and seats only: the transmission label is stored untranslated in the
  // catalogue, and a card has no room for a word that would be wrong in French.
  return [l.year, l.seats ? `${l.seats} ${isFr ? 'places' : 'مقاعد'}` : null]
    .filter(Boolean)
    .join(' · ');
}

export const listingHref = (l: Listing): string =>
  `/${isPropertyOf(l) ? 'property' : 'car'}/${l.id}`;

/** A listing with no real agency behind it: demo data, not an invented company. */
export const isDemoListing = (l: Listing): boolean =>
  Boolean(l.isDemo) || /demo/i.test(String(l.ownerName ?? ''));

export function useCatalogue() {
  const { data } = trpc.listings.list.useQuery();
  const all = (Array.isArray(data) ? data : []) as unknown as Listing[];
  const listings = all.filter((l) => photoOf(l));
  return {
    all,
    listings,
    cars: listings.filter((l) => !isPropertyOf(l)),
    properties: listings.filter((l) => isPropertyOf(l)),
  };
}

export type EmptyMode = 'two' | 'none' | null;

export function useEmptyMode(): EmptyMode {
  if (typeof window === 'undefined') return null;
  const value = new URLSearchParams(window.location.search).get('empty');
  return value === 'two' || value === 'none' ? value : null;
}

export const DEMO_CITY_TWO = 'مراكش';
export const DEMO_CITY_NONE = 'ورزازات';

export function citiesWithOffers(listings: Listing[]): Array<[string, number]> {
  const counts = new Map<string, number>();
  listings.forEach((l) => {
    if (!l.city) return;
    counts.set(l.city, (counts.get(l.city) ?? 0) + 1);
  });
  return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
}

export function useSearchState(initialCity = 'الدار البيضاء') {
  const [, setLocation] = useLocation();
  const [tab, setTab] = useState<'car' | 'property'>('car');
  const [city, setCity] = useState(initialCity);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const submit = () => {
    const params = new URLSearchParams();
    params.set('type', tab);
    if (city) params.set('city', city);
    if (from) params.set('startDate', from);
    if (to && (!from || to >= from)) params.set('endDate', to);
    setLocation(`/search?${params.toString()}`);
  };

  return { tab, setTab, city, setCity, from, setFrom, to, setTo, submit };
}

export function offersLabel(count: number, isFr: boolean): string {
  if (isFr) return `${count} offre${count === 1 ? '' : 's'}`;
  if (count === 1) return 'عرض واحد';
  if (count === 2) return 'عرضان';
  if (count <= 10) return `${count} عروض`;
  return `${count} عرضاً`;
}

/** Photographs that hold up as the single image of a first screen. */
const HERO_PREFERENCE = [16, 22, 15, 17, 18, 19, 23];

export function pickHero(listings: Listing[]): Listing | undefined {
  for (const id of HERO_PREFERENCE) {
    const found = listings.find((l) => Number(l.id) === id);
    if (found) return found;
  }
  return listings[0];
}

// These cards are built for two languages (Arabic and French), so the flag is
// the whole language choice here; the word still comes from the one map.
export const money = (value: number | null, isFr: boolean): string =>
  value ? formatMad(value, isFr ? 'fr' : 'ar') : isFr ? 'Sur demande' : 'بالطلب';
