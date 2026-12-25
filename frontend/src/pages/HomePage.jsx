import {
  ArrowRight,
  Clock,
  Crosshair,
  MapPin,
  Navigation,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Store,
  Truck,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getErrorMessage } from '../api/client.js';
import FloatingBagBar from '../components/FloatingBagBar.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useLocation } from '../context/LocationContext.jsx';

const SHOP_CATEGORIES = [
  { id: 'All', label: 'All Shops', icon: '🏪' },
  { id: 'Kirana', label: 'Kirana', icon: '🌾' },
  { id: 'Dairy', label: 'Dairy', icon: '🥛' },
  { id: 'Bakery', label: 'Bakery', icon: '🥐' },
  { id: 'Medical', label: 'Medical', icon: '💊' },
  { id: 'Vegetables', label: 'Vegetables', icon: '🥬' },
  { id: 'Toy & Gifting', label: 'Toy & Gifting', icon: '🎁' },
  { id: 'Other', label: 'Other', icon: '🛍️' },
];

const SHOP_CARD_GRADIENT = {
  Kirana: 'from-[#1B5E3A] to-[#2E7D32]',
  Dairy: 'from-[#0F766E] to-[#14B8A6]',
  Bakery: 'from-[#9A3412] to-[#F58220]',
  Medical: 'from-[#0369A1] to-[#0284C7]',
  Vegetables: 'from-[#15803D] to-[#22C55E]',
  'Toy & Gifting': 'from-[#EA580C] to-[#F59E0B]',
  Other: 'from-[#334155] to-[#475569]',
};

const RADIUS_OPTIONS = [10, 15, 20];

const PROMISE_ITEMS = [
  {
    num: '01',
    icon: Store,
    title: '10–20 km Hyperlocal Radius',
    desc: 'Only nearby neighborhood shops appear so orders stay fast and fresh.',
  },
  {
    num: '02',
    icon: Truck,
    title: 'Live Rider Map & ETA',
    desc: 'Track each shop’s dedicated delivery partner moving live to your door.',
  },
  {
    num: '03',
    icon: ShieldCheck,
    title: 'Doorstep OTP & COD',
    desc: 'Pay cash at the door and verify delivery with your 4-digit OTP.',
  },
];

function RationWalaPromiseCard() {
  return (
    <div className="space-y-3 rounded-2xl border border-white/10 bg-[#111115]/90 p-5">
      <div className="flex items-center gap-3 pb-1">
        <img
          src="/logo.png"
          alt="RationWala"
          className="h-11 w-11 rounded-full object-cover shadow-md ring-1 ring-[#D4AF37]/40"
        />
        <div>
          <p className="font-serif text-base font-bold leading-none">
            <span className="rw-wordmark-ration text-[#F5F2EB]">Ration</span>
            <span className="text-[#F58220]">Wala</span>
          </p>
          <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#D4AF37]">
            The RationWala Promise
          </p>
        </div>
      </div>
      {PROMISE_ITEMS.map((item) => {
        const Icon = item.icon;
        return (
          <div
            key={item.num}
            className="flex items-start gap-3.5 rounded-xl border border-white/5 bg-white/[0.02] p-3"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#D4AF37]/30 bg-[#D4AF37]/10 text-[#D4AF37]">
              <Icon className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-semibold text-[#F5F2EB]">
                <span className="mr-1.5 text-[#D4AF37]">{item.num}</span>
                {item.title}
              </p>
              <p className="mt-0.5 text-xs text-stone-400">{item.desc}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function HomePage() {
  const { coords, status: gpsStatus, error: gpsError, radiusKm, setRadiusKm, refreshLocation } =
    useLocation();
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

  // Re-query automatically whenever live GPS coordinates or selected 10-20 km radius changes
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

  // Instant client-side filtering across name, category, area, address, and pincode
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
    <div className={`space-y-8 animate-fade-up sm:space-y-10 ${itemsCount > 0 ? 'pb-24' : ''}`}>
      {/* Mobile-First Hero: Location + Instant Search at Top */}
      <section className="relative overflow-visible rounded-3xl border border-white/10 bg-gradient-to-br from-[#16161B] via-[#101014] to-[#0A0A0B] p-4 sm:p-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden rounded-3xl"
        >
          <div className="rw-hero-orb absolute -right-24 -top-24 z-0 h-72 w-72 rounded-full bg-[#D4AF37]/10 blur-3xl" />
        </div>

        <div className="relative z-10 grid items-center gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#D4AF37] sm:px-3.5 sm:text-[11px]">
              <Sparkles className="h-3 w-3 shrink-0" />
              Hyperlocal 10–20 km Discovery
            </div>

            <h1 className="mt-3 font-serif text-2xl font-semibold leading-tight text-[#F5F2EB] sm:mt-5 sm:text-5xl">
              Everyday essentials, delivered with neighborhood trust.
            </h1>

            <p className="mt-2.5 hidden max-w-xl text-sm leading-relaxed text-stone-400 sm:mt-4 sm:block sm:text-base">
              Discover trusted local kirana, dairy, bakery, medical, and gifting shops within
              10–20 km of your live location — delivered by each shop&apos;s own dedicated rider.
            </p>

            {/* Live GPS Location & 10-20 km Radius Bar */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D4AF37]/25 bg-[#121216] px-3.5 py-3 text-xs sm:mt-6 sm:px-4">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/10 text-[#D4AF37]">
                  <Navigation className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="font-semibold text-[#F5F2EB]">
                    {coords
                      ? `Shops within ${radiusKm} km of you`
                      : gpsStatus === 'locating'
                        ? 'Detecting live GPS...'
                        : 'GPS location not connected'}
                  </p>
                  <p className="truncate text-[11px] text-stone-400">
                    {coords
                      ? `GPS: ${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}`
                      : gpsError || 'Allow location to filter shops within 10–20 km.'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {RADIUS_OPTIONS.map((km) => (
                  <button
                    key={km}
                    type="button"
                    onClick={() => setRadiusKm(km)}
                    className={`min-h-[36px] rounded-full px-3 py-1.5 text-xs font-semibold transition active:scale-[0.97] ${
                      radiusKm === km
                        ? 'bg-[#D4AF37] text-black'
                        : 'border border-white/15 bg-[#18181D] text-stone-300 hover:border-[#D4AF37]/50'
                    }`}
                  >
                    {km} km
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => refreshLocation()}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-3.5 py-1.5 text-xs font-semibold text-[#D4AF37] transition hover:bg-[#D4AF37] hover:text-black active:scale-[0.97]"
                >
                  <Crosshair className="h-3.5 w-3.5" />
                  {coords ? 'Refresh GPS' : 'Detect GPS'}
                </button>
              </div>
            </div>

            {/* Instant Global Shop Search Bar with Live Suggestions */}
            <form
              onSubmit={handleSearch}
              className="mt-3.5 grid gap-2.5 rounded-2xl border border-white/10 bg-[#0A0A0B]/90 p-3 sm:mt-4 sm:grid-cols-12"
            >
              <div className="relative sm:col-span-5">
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
                  className="min-h-[42px] w-full rounded-xl border border-white/10 bg-[#16161B] py-2.5 pl-9 pr-10 text-sm text-[#F5F2EB] placeholder:text-stone-500 focus:border-[#D4AF37] focus:outline-none"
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
                        {matchingCategories.map((cat) => (
                          <button
                            key={cat.id}
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              setSelectedCategory(cat.id);
                              setSearchQuery('');
                              setSearchFocused(false);
                            }}
                            className="inline-flex items-center gap-1 rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-2.5 py-1 text-[11px] font-semibold text-[#D4AF37]"
                          >
                            <span>{cat.icon}</span>
                            <span>Filter {cat.label}</span>
                          </button>
                        ))}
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
                                <p className="truncate font-semibold text-[#F5F2EB]">{shop.name}</p>
                                <p className="truncate text-[11px] text-stone-400">
                                  {shop.category} • {shop.area}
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
                        No shop matched “{searchQuery}”. Try area name or reset filters.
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
                className="min-h-[42px] rounded-xl border border-white/10 bg-[#16161B] px-3 py-2.5 text-sm text-[#F5F2EB] placeholder:text-stone-500 focus:border-[#D4AF37] focus:outline-none sm:col-span-2"
              />

              <div className="flex flex-wrap items-center gap-4 px-1 text-xs text-stone-300 sm:col-span-2 sm:px-2">
                <label className="flex min-h-[36px] cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={openOnly}
                    onChange={(e) => {
                      setOpenOnly(e.target.checked);
                      fetchShops({ openOnly: e.target.checked });
                    }}
                    className="h-4 w-4 accent-[#D4AF37]"
                  />
                  Open
                </label>
                <label className="flex min-h-[36px] cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={deliverableOnly}
                    onChange={(e) => {
                      setDeliverableOnly(e.target.checked);
                      fetchShops({ deliverableOnly: e.target.checked });
                    }}
                    className="h-4 w-4 accent-[#D4AF37]"
                  />
                  Delivers
                </label>
              </div>

              <div className="flex gap-2 sm:col-span-3">
                <button
                  type="submit"
                  className="flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#D4AF37] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-black transition hover:bg-[#E5C158] active:scale-[0.98]"
                >
                  <Search className="h-3.5 w-3.5" />
                  Search
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="min-h-[42px] rounded-xl border border-white/15 px-3.5 py-2.5 text-xs font-medium text-stone-300 transition hover:border-white/30 hover:text-white active:scale-[0.98]"
                >
                  Reset
                </button>
              </div>
            </form>
          </div>

          {/* Right Editorial Pillar Card (Desktop Hero; moved below shops on mobile) */}
          <div className="hidden lg:col-span-5 lg:block">
            <RationWalaPromiseCard />
          </div>
        </div>
      </section>

      {/* Shop Directory */}
      <section className="space-y-4 sm:space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#D4AF37]">
              {locationActive ? `Within ${appliedRadiusKm} km of You` : 'Curated Storefronts'}
            </p>
            <h2 className="mt-1 font-serif text-2xl font-semibold text-[#F5F2EB] sm:text-3xl">
              Local Shops Near You
            </h2>
          </div>
          <span className="text-xs text-stone-400">{visibleShops.length} storefront(s)</span>
        </div>

        {/* Blinkit-Style Visual Category Tiles */}
        <div className="flex gap-2.5 overflow-x-auto pb-1">
          {SHOP_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`flex min-h-[68px] min-w-[84px] shrink-0 flex-col items-center justify-center gap-1.5 rounded-2xl border px-3 py-2.5 text-center text-xs font-semibold transition active:scale-[0.97] ${
                selectedCategory === cat.id
                  ? 'border-[#D4AF37] bg-[#D4AF37] text-black shadow-sm'
                  : 'border-white/10 bg-[#141417] text-stone-300 hover:border-[#D4AF37]/50'
              }`}
            >
              <span className="text-xl leading-none">{cat.icon}</span>
              <span className="whitespace-nowrap text-[11px]">{cat.label}</span>
            </button>
          ))}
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
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-56 animate-pulse rounded-2xl border border-white/10 bg-[#141417]"
              />
            ))}
          </div>
        ) : visibleShops.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/15 bg-[#141417] p-8 text-center sm:p-12">
            <Store className="mx-auto h-9 w-9 text-[#D4AF37]/70" />
            <p className="mt-3 font-serif text-lg text-[#F5F2EB]">
              {hasActiveFilters
                ? 'No shops matched your current filters'
                : locationActive
                  ? `No shops found within ${appliedRadiusKm} km`
                  : 'No shops available yet'}
            </p>
            <p className="mt-1 text-xs text-stone-400">
              {hasActiveFilters
                ? 'Try clearing your search or switching category chips to view all nearby stores.'
                : locationActive
                  ? 'Try expanding the radius to 20 km or refreshing your GPS location.'
                  : 'Try refreshing, or sign up as a shopkeeper to list your neighborhood store.'}
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleReset}
                  className="min-h-[40px] rounded-full bg-[#D4AF37] px-5 py-2 text-xs font-bold uppercase tracking-wider text-black transition hover:bg-[#E5C158]"
                >
                  Clear Search &amp; Filters
                </button>
              )}
              {locationActive && radiusKm < 20 && (
                <button
                  type="button"
                  onClick={() => setRadiusKm(20)}
                  className="min-h-[40px] rounded-full border border-[#D4AF37]/50 bg-[#D4AF37]/10 px-5 py-2 text-xs font-bold uppercase tracking-wider text-[#D4AF37] transition hover:bg-[#D4AF37] hover:text-black"
                >
                  Expand Radius to 20 km
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {visibleShops.map((shop) => {
              const bannerGrad = SHOP_CARD_GRADIENT[shop.category] || SHOP_CARD_GRADIENT.Other;
              return (
                <Link
                  key={shop._id}
                  to={`/shops/${shop._id}`}
                  className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-white/10 bg-[#141417] transition duration-300 hover:-translate-y-1 hover:border-[#D4AF37]/50 hover:shadow-[0_12px_40px_-15px_rgba(27,94,58,0.22)]"
                >
                  <div>
                    {/* Zomato-style Storefront Banner Strip */}
                    <div
                      className={`rw-shop-banner relative flex h-24 flex-col justify-between bg-gradient-to-br ${bannerGrad} px-4 py-3`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full bg-black/25 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider backdrop-blur-sm">
                          {shop.category}
                        </span>
                        {shop.etaMinutes ? (
                          <span className="rw-eta-chip rounded-full px-2.5 py-0.5 text-[11px] font-extrabold shadow-sm">
                            ~{shop.etaMinutes} mins
                          </span>
                        ) : (
                          <span className="rounded-full bg-black/25 px-2.5 py-0.5 text-[10px] font-semibold backdrop-blur-sm">
                            Local Store
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                        <span className="inline-flex items-center gap-1 rounded-full bg-black/25 px-2 py-0.5 backdrop-blur-sm">
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              shop.isOpen ? 'bg-emerald-300' : 'bg-red-300'
                            }`}
                          />
                          {shop.isOpen ? 'Open Now' : 'Closed'}
                        </span>
                        {shop.distanceKm !== undefined && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-black/25 px-2 py-0.5 backdrop-blur-sm">
                            <Navigation className="h-2.5 w-2.5" />
                            {shop.distanceKm} km
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="p-5 pb-4">
                      <h3 className="font-serif text-xl font-semibold text-[#F5F2EB] transition group-hover:text-[#D4AF37]">
                        {shop.name}
                      </h3>
                      <p className="mt-1.5 flex items-center gap-1.5 text-xs text-stone-400">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-[#D4AF37]/80" />
                        {shop.area}, {shop.pincode}
                      </p>
                      {shop.deliveryEnabled === false ? (
                        <p className="mt-2 inline-flex items-center gap-1 rounded-full border border-red-500/30 bg-red-500/10 px-2.5 py-0.5 text-[11px] font-medium text-red-300">
                          Home delivery paused
                        </p>
                      ) : shop.withinDeliveryRange === false ? (
                        <p className="mt-2 inline-flex items-center gap-1 rounded-full border border-amber-500/35 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-300">
                          Outside shop&apos;s {shop.deliveryRadiusKm ?? 10} km delivery range
                        </p>
                      ) : (
                        <p className="mt-2 flex items-center gap-1.5 text-[11px] font-medium text-emerald-300/90">
                          <Clock className="h-3 w-3 shrink-0" />
                          Delivers up to {shop.deliveryRadiusKm ?? 10} km
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-white/10 px-5 py-3.5 text-xs text-stone-400">
                    <div>
                      <span>
                        Delivery:{' '}
                        <strong className="text-stone-200">
                          {shop.deliveryFee > 0 ? `₹${shop.deliveryFee}` : 'Free'}
                        </strong>
                      </span>
                      <span className="mx-2 text-stone-600">•</span>
                      <span>
                        Min <strong className="text-stone-200">₹{shop.minOrder || 0}</strong>
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 font-semibold text-[#D4AF37] transition group-hover:translate-x-0.5">
                      Browse <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* Mobile Promise Section (shown below shops on < lg so shops come first) */}
      <section className="lg:hidden">
        <RationWalaPromiseCard />
      </section>

      {/* Sticky Bag Bar across Home too when user already has items in bag */}
      <FloatingBagBar />
    </div>
  );
}
