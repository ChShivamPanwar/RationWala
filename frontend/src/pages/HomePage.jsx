import {
  ArrowRight,
  Carrot,
  Clock,
  Croissant,
  Crosshair,
  Gift,
  MapPin,
  Milk,
  Navigation,
  Pill,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingBag,
  Store,
  Truck,
  Wheat,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getErrorMessage } from '../api/client.js';
import FloatingBagBar from '../components/FloatingBagBar.jsx';
import ProductImage from '../components/ProductImage.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useLocation } from '../context/LocationContext.jsx';

const SHOP_CATEGORIES = [
  { id: 'All', label: 'All Shops', icon: Store },
  { id: 'Kirana', label: 'Kirana', icon: Wheat },
  { id: 'Dairy', label: 'Dairy', icon: Milk },
  { id: 'Bakery', label: 'Bakery', icon: Croissant },
  { id: 'Medical', label: 'Pharmacy', icon: Pill },
  { id: 'Vegetables', label: 'Vegetables', icon: Carrot },
  { id: 'Toy & Gifting', label: 'Toys & Gifts', icon: Gift },
  { id: 'Other', label: 'Other', icon: ShoppingBag },
];

// Soft, muted category tints so store name & details remain the primary visual focus
const SHOP_CARD_TINT = {
  Kirana: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  Dairy: 'bg-sky-500/10 text-sky-400 border-sky-500/20',
  Bakery: 'bg-amber-500/10 text-amber-300 border-amber-500/20',
  Medical: 'bg-sky-500/10 text-sky-300 border-sky-500/20',
  Vegetables: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20',
  'Toy & Gifting': 'bg-amber-500/10 text-amber-300 border-amber-500/20',
  Other: 'bg-white/5 text-stone-300 border-white/10',
};

const CATEGORY_ICON_MAP = Object.fromEntries(SHOP_CATEGORIES.map((c) => [c.id, c.icon]));
const CATEGORY_LABEL_MAP = Object.fromEntries(SHOP_CATEGORIES.map((c) => [c.id, c.label]));
const RADIUS_OPTIONS = [10, 15, 20];

/**
 * Cleans erratic comma spacing (" , " -> ", ") and title-cases all-lowercase
 * merchant names/addresses while preserving intentional mixed-case branding.
 */
function formatMerchantText(value) {
  if (!value) return '';
  const cleaned = String(value)
    .replace(/\s*,\s*/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned && cleaned === cleaned.toLowerCase()) {
    return cleaned.replace(/\b([a-z])/g, (ch) => ch.toUpperCase());
  }
  return cleaned;
}

const PROMISE_ITEMS = [
  {
    num: '01',
    icon: Store,
    title: 'Up to 20 km Delivery Radius',
    desc: 'Order from neighborhood stores for quick doorstep delivery.',
  },
  {
    num: '02',
    icon: Truck,
    title: 'Live Rider Map & ETA',
    desc: 'Each shop’s own rider tracked live on the map.',
  },
  {
    num: '03',
    icon: ShieldCheck,
    title: 'Secure PIN & Cash on Delivery',
    desc: 'Pay cash on delivery with a secure 4-digit code.',
  },
];

function RationWalaPromiseSection() {
  return (
    <section className="rounded-2xl border border-white/10 bg-[#111115]/90 p-4 sm:p-5">
      <div className="mb-3 flex items-center gap-2.5">
        <img
          src="/logo.png"
          alt="RationWala"
          className="h-9 w-9 rounded-full object-cover ring-1 ring-[#D4AF37]/40"
        />
        <div>
          <p className="font-serif text-sm font-bold leading-none">
            <span className="rw-wordmark-ration text-[#F5F2EB]">Ration</span>
            <span className="text-[#F58220]">Wala</span>
          </p>
          <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#D4AF37]">
            The RationWala Promise
          </p>
        </div>
      </div>

      <div className="grid gap-2.5 md:grid-cols-3">
        {PROMISE_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.num}
              className="flex items-start gap-3 rounded-xl border border-white/5 bg-white/[0.02] p-3"
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#D4AF37]/30 bg-[#D4AF37]/10 text-[#D4AF37]">
                <Icon className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#F5F2EB]">
                  <span className="text-[#D4AF37]">{item.num}.</span> {item.title}
                </p>
                <p className="mt-0.5 text-[11px] text-stone-400">{item.desc}</p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export default function HomePage() {
  const { coords, status: gpsStatus, radiusKm, setRadiusKm, refreshLocation } = useLocation();
  const { itemsCount } = useCart();

  const [shops, setShops] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [pincode, setPincode] = useState('');
  const [openOnly, setOpenOnly] = useState(false);
  const [deliverableOnly, setDeliverableOnly] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [locationActive, setLocationActive] = useState(false);
  const [appliedRadiusKm, setAppliedRadiusKm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function fetchShops(overrides = {}) {
    setLoading(true);
    setError('');
    try {
      const openVal = overrides.openOnly !== undefined ? overrides.openOnly : openOnly;
      const delivVal =
        overrides.deliverableOnly !== undefined ? overrides.deliverableOnly : deliverableOnly;
      const radVal = overrides.radiusKm !== undefined ? overrides.radiusKm : radiusKm;
      const activeCoords = overrides.coords !== undefined ? overrides.coords : coords;

      const params = {};
      if (openVal) params.openOnly = 'true';
      if (delivVal) params.deliverableOnly = 'true';
      if (activeCoords) {
        params.lat = activeCoords.lat;
        params.lng = activeCoords.lng;
        params.radiusKm = radVal;
      }

      const res = await api.get('/shops', { params });
      setShops(res.data.shops || []);
      setLocationActive(Boolean(res.data.locationActive));
      setAppliedRadiusKm(res.data.appliedRadiusKm ?? null);
    } catch (err) {
      setError(getErrorMessage(err, 'Could not load shops'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchShops();
  }, [coords?.lat, coords?.lng, radiusKm]);

  function handleSearch(e) {
    e.preventDefault();
    setSearchFocused(false);
    fetchShops();
  }

  function handleReset() {
    setSearchQuery('');
    setPincode('');
    setOpenOnly(false);
    setDeliverableOnly(false);
    setSelectedCategory('All');
    setSearchFocused(false);
    fetchShops({ openOnly: false, deliverableOnly: false });
  }

  const trimmedQuery = searchQuery.trim().toLowerCase();
  const trimmedPin = pincode.trim();
  const hasActiveFilters = Boolean(
    trimmedQuery || trimmedPin || openOnly || deliverableOnly || selectedCategory !== 'All'
  );

  const matchesSearchOrPin = shops.filter((s) => {
    const matchesQuery =
      !trimmedQuery ||
      [s.name, s.category, s.area, s.address, s.pincode]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(trimmedQuery));
    const matchesPin = !trimmedPin || String(s.pincode || '').startsWith(trimmedPin);
    return matchesQuery && matchesPin;
  });

  const visibleShops =
    selectedCategory === 'All'
      ? matchesSearchOrPin
      : matchesSearchOrPin.filter((s) => s.category === selectedCategory);

  const searchSuggestions = trimmedQuery ? matchesSearchOrPin.slice(0, 5) : [];
  const matchingCategories = trimmedQuery
    ? SHOP_CATEGORIES.filter(
        (cat) => cat.id !== 'All' && cat.label.toLowerCase().includes(trimmedQuery)
      )
    : [];

  return (
    <div className={`space-y-6 animate-fade-up sm:space-y-8 ${itemsCount > 0 ? 'pb-24' : ''}`}>
      {/* Compact Top Location & Instant Search */}
      <section className="relative overflow-visible rounded-3xl border border-white/10 bg-gradient-to-br from-[#16161B] via-[#101014] to-[#0A0A0B] p-4 sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden rounded-3xl"
        >
          <div className="rw-hero-orb absolute -right-24 -top-24 z-0 h-56 w-56 rounded-full bg-[#D4AF37]/10 blur-3xl" />
        </div>

        <div className="relative z-10 space-y-3.5">
          <h1 className="font-serif text-xl font-semibold text-[#F5F2EB] sm:text-3xl">
            Local shops, fast doorstep delivery
          </h1>

          <div className="space-y-2.5 rounded-2xl border border-white/10 bg-[#0A0A0B]/90 p-2.5 sm:p-3">
            {/* Location & distance filters integrated immediately above search inputs, left-aligned */}
            <div className="flex flex-wrap items-center justify-start gap-1.5">
              <span className="inline-flex items-center gap-1 pr-1 text-xs font-medium text-stone-400">
                <Navigation className="h-3.5 w-3.5 text-[#D4AF37]" />
                {coords
                  ? `${radiusKm} km`
                  : gpsStatus === 'locating'
                    ? 'Locating...'
                    : 'Any distance'}
              </span>
              {RADIUS_OPTIONS.map((km) => (
                <button
                  key={km}
                  type="button"
                  onClick={() => setRadiusKm(km)}
                  className={`min-h-[32px] rounded-full px-2.5 py-1 text-[11px] font-semibold transition active:scale-[0.97] ${
                    radiusKm === km
                      ? 'rw-radius-pill-active border border-[#D4AF37] bg-[#D4AF37]/15 text-[#D4AF37]'
                      : 'border border-white/15 bg-[#18181D] text-stone-300 hover:border-[#D4AF37]/50'
                  }`}
                >
                  {km} km
                </button>
              ))}
              <button
                type="button"
                onClick={() => refreshLocation()}
                className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-3 py-1 text-[11px] font-semibold text-[#D4AF37] transition hover:bg-[#D4AF37] hover:text-black active:scale-[0.97]"
              >
                <Crosshair className="h-3 w-3" />
                {coords ? 'GPS On' : 'Use my location'}
              </button>
            </div>

            <form
              onSubmit={handleSearch}
              className="grid items-center gap-2.5 sm:grid-cols-12"
            >
            <div className="relative sm:col-span-4">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-500" />
              <input
                type="text"
                placeholder="Search shop, category, or area..."
                value={searchQuery}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 160)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchFocused(true);
                }}
                aria-label="Search local shops"
                className="min-h-[42px] w-full rounded-xl border border-white/10 bg-[#16161B] py-2 pl-9 pr-10 text-sm text-[#F5F2EB] placeholder:text-stone-500 focus:border-[#D4AF37] focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-stone-400 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              )}

              {searchFocused && trimmedQuery.length > 0 && (
                <div className="absolute left-0 right-0 top-full z-30 mt-1.5 overflow-hidden rounded-2xl border border-white/15 bg-[#141417] shadow-2xl">
                  {matchingCategories.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 border-b border-white/10 px-3 py-2">
                      {matchingCategories.map((cat) => {
                        const CatIcon = cat.icon;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              setSelectedCategory(cat.id);
                              setSearchQuery('');
                              setSearchFocused(false);
                            }}
                            className="inline-flex items-center gap-1.5 rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-2.5 py-1 text-[11px] font-semibold text-[#D4AF37]"
                          >
                            <CatIcon className="h-3 w-3" strokeWidth={1.75} />
                            <span>{cat.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {searchSuggestions.length > 0 ? (
                    <ul className="divide-y divide-white/10">
                      {searchSuggestions.map((shop) => (
                        <li key={shop._id}>
                          <Link
                            to={`/shops/${shop._id}`}
                            className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs transition hover:bg-white/5"
                          >
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-[#F5F2EB]">
                                {formatMerchantText(shop.name)}
                              </p>
                              <p className="truncate text-[11px] text-stone-400">
                                {CATEGORY_LABEL_MAP[shop.category] || shop.category} •{' '}
                                {formatMerchantText(shop.area)}
                              </p>
                            </div>
                            <span className="shrink-0 text-[11px] font-semibold text-[#D4AF37]">
                              {shop.distanceKm !== undefined ? `${shop.distanceKm} km` : 'Open →'}
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="px-3.5 py-2.5 text-xs text-stone-400">
                      No match for “{searchQuery}”.
                    </p>
                  )}
                </div>
              )}
            </div>

            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              placeholder="Pincode"
              value={pincode}
              onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              aria-label="Filter by 6-digit pincode"
              className="min-h-[42px] rounded-xl border border-white/10 bg-[#16161B] px-3 py-2 text-sm text-[#F5F2EB] placeholder:text-stone-500 focus:border-[#D4AF37] focus:outline-none sm:col-span-2"
            />

            <div className="flex h-[42px] flex-nowrap items-center justify-center gap-4 px-1 text-xs text-stone-300 sm:col-span-3">
              <label className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap leading-none">
                <input
                  type="checkbox"
                  checked={openOnly}
                  onChange={(e) => {
                    setOpenOnly(e.target.checked);
                    fetchShops({ openOnly: e.target.checked });
                  }}
                  className="m-0 h-4 w-4 accent-[#D4AF37]"
                />
                <span>Open</span>
              </label>
              <label className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap leading-none">
                <input
                  type="checkbox"
                  checked={deliverableOnly}
                  onChange={(e) => {
                    setDeliverableOnly(e.target.checked);
                    fetchShops({ deliverableOnly: e.target.checked });
                  }}
                  className="m-0 h-4 w-4 accent-[#D4AF37]"
                />
                <span>Home delivery</span>
              </label>
            </div>

            <div className="flex gap-2 sm:col-span-3">
              <button
                type="submit"
                className="flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#D4AF37] px-4 py-2 text-xs font-bold uppercase tracking-wider text-black transition hover:bg-[#E5C158] active:scale-[0.98]"
              >
                <Search className="h-3.5 w-3.5" />
                Search
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="self-center bg-transparent px-2.5 py-1.5 text-xs font-medium text-stone-400 transition hover:text-[#F5F2EB] active:scale-[0.98]"
              >
                Reset
              </button>
            </div>
          </form>
          </div>
        </div>
      </section>

      {/* Shop Directory */}
      <section className="space-y-4">
        <div className="flex items-end justify-between gap-3">
          <h2 className="font-serif text-xl font-semibold text-[#F5F2EB] sm:text-2xl">
            {locationActive ? `Shops within ${appliedRadiusKm} km` : 'Nearby Shops'}
          </h2>
          <span className="text-xs text-stone-400">{visibleShops.length} shops</span>
        </div>

        {/* Visual Category Chips — evenly distributed across the full container width */}
        <div className="grid grid-cols-4 gap-2 sm:gap-2.5 lg:grid-cols-8">
          {SHOP_CATEGORIES.map((cat) => {
            const CatIcon = cat.icon;
            const active = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`flex min-h-[68px] w-full flex-col items-center justify-center gap-1.5 rounded-2xl border px-2 py-2.5 text-center text-xs font-semibold transition active:scale-[0.97] ${
                  active
                    ? 'rw-category-chip-active border-[#D4AF37] bg-[#D4AF37]/15 text-[#D4AF37] shadow-sm'
                    : 'border-white/10 bg-[#141417] text-stone-300 hover:border-[#D4AF37]/50'
                }`}
              >
                <CatIcon
                  className="h-5 w-5 shrink-0 text-[#D4AF37]"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span className="w-full truncate text-[11px]">{cat.label}</span>
              </button>
            );
          })}
        </div>

        {error && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => fetchShops()}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-red-400/40 bg-red-500/15 px-4 py-1.5 text-xs font-semibold text-red-200 transition hover:bg-red-500 hover:text-white"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </button>
          </div>
        )}

        {loading ? (
          <div className="grid gap-3.5 sm:grid-cols-2">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-32 animate-pulse rounded-2xl border border-white/10 bg-[#141417]"
              />
            ))}
          </div>
        ) : visibleShops.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/15 bg-[#141417] p-8 text-center">
            <Store className="mx-auto h-8 w-8 text-[#D4AF37]/70" />
            <p className="mt-2.5 font-serif text-base text-[#F5F2EB]">
              {hasActiveFilters
                ? 'No shops matched these filters'
                : locationActive
                  ? `No shops within ${appliedRadiusKm} km`
                  : 'No shops available yet'}
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleReset}
                  className="min-h-[38px] rounded-full bg-[#D4AF37] px-5 py-2 text-xs font-bold uppercase tracking-wider text-black transition hover:bg-[#E5C158]"
                >
                  Clear Filters
                </button>
              )}
              {locationActive && radiusKm < 20 && (
                <button
                  type="button"
                  onClick={() => setRadiusKm(20)}
                  className="min-h-[38px] rounded-full border border-[#D4AF37]/50 bg-[#D4AF37]/10 px-5 py-2 text-xs font-bold uppercase tracking-wider text-[#D4AF37] transition hover:bg-[#D4AF37] hover:text-black"
                >
                  Try 20 km
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="grid gap-3.5 sm:grid-cols-2">
            {visibleShops.map((shop) => {
              const tileTint = SHOP_CARD_TINT[shop.category] || SHOP_CARD_TINT.Other;
              const CategoryIcon = CATEGORY_ICON_MAP[shop.category] || Store;

              return (
                <Link
                  key={shop._id}
                  to={`/shops/${shop._id}`}
                  className="group flex min-h-[124px] overflow-hidden rounded-2xl border border-white/10 bg-[#141417] transition duration-200 hover:border-[#D4AF37]/50 hover:shadow-[0_10px_30px_-15px_rgba(27,94,58,0.22)]"
                >
                  {/* LEFT: Shop Banner Photo or Subtle Muted Category Tile */}
                  <div className="relative w-28 shrink-0 overflow-hidden border-r border-white/10 sm:w-36">
                    {shop.bannerUrl ? (
                      <ProductImage
                        src={shop.bannerUrl}
                        alt={shop.name}
                        category={shop.category}
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <div className="rw-shop-tile-muted flex h-full w-full flex-col items-center justify-center bg-[#18181D] p-2.5 text-center">
                        <span
                          className={`flex h-11 w-11 items-center justify-center rounded-2xl border ${tileTint}`}
                        >
                          <CategoryIcon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                        </span>
                        <span className="mt-2 max-w-full truncate rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] font-medium text-stone-400">
                          {CATEGORY_LABEL_MAP[shop.category] || shop.category}
                        </span>
                      </div>
                    )}

                    <span
                      className={`absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-black/75 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-sm`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          shop.isOpen ? 'bg-emerald-400' : 'bg-red-400'
                        }`}
                      />
                      {shop.isOpen ? 'Open' : 'Closed'}
                    </span>

                    {shop.etaMinutes && (
                      <span className="absolute bottom-2 left-2 rounded-full bg-black/75 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-sm">
                        ~{shop.etaMinutes}m
                      </span>
                    )}
                  </div>

                  {/* RIGHT: Minimal Short Details */}
                  <div className="flex min-w-0 flex-1 flex-col justify-between p-3 sm:p-4">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="truncate font-serif text-base font-semibold text-[#F5F2EB] transition group-hover:text-[#D4AF37] sm:text-lg">
                          {formatMerchantText(shop.name)}
                        </h3>
                        {shop.distanceKm !== undefined && (
                          <span className="shrink-0 text-[11px] font-semibold text-[#D4AF37]">
                            {shop.distanceKm} km
                          </span>
                        )}
                      </div>

                      <p className="mt-1 flex items-center gap-1 truncate text-xs text-stone-400">
                        <MapPin className="h-3 w-3 shrink-0 text-[#D4AF37]/80" />
                        <span className="truncate">
                          {formatMerchantText(shop.area)}, {shop.pincode}
                        </span>
                      </p>

                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        {shop.deliveryEnabled === false ? (
                          <span className="rounded-full border border-red-500/30 bg-red-500/10 px-2 py-0.5 text-[10px] font-semibold text-red-300">
                            No delivery
                          </span>
                        ) : shop.withinDeliveryRange === false ? (
                          <span className="rounded-full border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                            Out of range
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                            <Clock className="h-2.5 w-2.5" />
                            Up to {shop.deliveryRadiusKm ?? 10} km
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2 text-[11px] text-stone-400">
                      <span className="truncate">
                        {shop.deliveryFee > 0 ? `₹${shop.deliveryFee} fee` : 'Free'} • Min ₹
                        {shop.minOrder || 0}
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-0.5 font-semibold text-[#D4AF37] transition group-hover:translate-x-0.5">
                        Visit shop <ArrowRight className="h-3 w-3" />
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* RationWala Promise always placed at the bottom */}
      <RationWalaPromiseSection />

      {/* Sticky Bag Bar */}
      <FloatingBagBar />
    </div>
  );
}
