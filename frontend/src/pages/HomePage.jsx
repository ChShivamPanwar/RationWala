import { ArrowRight, MapPin, Search, ShieldCheck, Sparkles, Store, Truck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getErrorMessage } from '../api/client.js';

const SHOP_CATEGORIES = [
  'All',
  'Kirana',
  'Dairy',
  'Bakery',
  'Medical',
  'Vegetables',
  'Toy & Gifting',
  'Other',
];

export default function HomePage() {
  const [shops, setShops] = useState([]);
  const [pincode, setPincode] = useState('');
  const [area, setArea] = useState('');
  const [openOnly, setOpenOnly] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function fetchShops(params = {}) {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/shops', { params });
      setShops(res.data.shops);
    } catch (err) {
      setError(getErrorMessage(err, 'Could not load shops'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchShops();
  }, []);

  function handleSearch(e) {
    e.preventDefault();
    const params = {};
    if (pincode.trim()) params.pincode = pincode.trim();
    if (area.trim()) params.area = area.trim();
    if (openOnly) params.openOnly = 'true';
    fetchShops(params);
  }

  function handleReset() {
    setPincode('');
    setArea('');
    setOpenOnly(false);
    setSelectedCategory('All');
    fetchShops();
  }

  const visibleShops =
    selectedCategory === 'All'
      ? shops
      : shops.filter((s) => s.category === selectedCategory);

  return (
    <div className="space-y-12 animate-fade-up">
      {/* Editorial Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-[#16161B] via-[#101014] to-[#0A0A0B] p-6 sm:p-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#D4AF37]/10 blur-3xl"
        />

        <div className="grid items-center gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#D4AF37]">
              <Sparkles className="h-3 w-3" />
              Hyperlocal Neighborhood Commerce
            </div>

            <h1 className="mt-5 font-serif text-3xl font-semibold leading-tight text-[#F5F2EB] sm:text-5xl">
              Everyday essentials, delivered with neighborhood trust.
            </h1>

            <p className="mt-4 max-w-xl text-sm leading-relaxed text-stone-400 sm:text-base">
              Shop directly from local kirana, dairy, bakery, and medical stores where big apps
              don&apos;t reach — delivered on time by each shop&apos;s own dedicated rider.
            </p>

            {/* Dark Glass Search Bar */}
            <form
              onSubmit={handleSearch}
              className="mt-7 grid gap-2.5 rounded-2xl border border-white/10 bg-[#0A0A0B]/90 p-3 sm:grid-cols-12"
            >
              <input
                type="text"
                maxLength={6}
                placeholder="Pincode (201002)"
                value={pincode}
                onChange={(e) => setPincode(e.target.value)}
                className="rounded-xl border border-white/10 bg-[#16161B] px-3.5 py-2.5 text-sm text-[#F5F2EB] placeholder:text-stone-500 focus:border-[#D4AF37] focus:outline-none sm:col-span-3"
              />
              <input
                type="text"
                placeholder="Area or Mohalla"
                value={area}
                onChange={(e) => setArea(e.target.value)}
                className="rounded-xl border border-white/10 bg-[#16161B] px-3.5 py-2.5 text-sm text-[#F5F2EB] placeholder:text-stone-500 focus:border-[#D4AF37] focus:outline-none sm:col-span-4"
              />
              <label className="flex cursor-pointer items-center gap-2 px-2 text-xs text-stone-300 sm:col-span-2">
                <input
                  type="checkbox"
                  checked={openOnly}
                  onChange={(e) => setOpenOnly(e.target.checked)}
                  className="h-4 w-4 accent-[#D4AF37]"
                />
                Open now
              </label>
              <div className="flex gap-2 sm:col-span-3">
                <button
                  type="submit"
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#D4AF37] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-black transition hover:bg-[#E5C158]"
                >
                  <Search className="h-3.5 w-3.5" />
                  Find
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="rounded-xl border border-white/15 px-3 py-2.5 text-xs text-stone-300 transition hover:border-white/30 hover:text-white"
                >
                  Reset
                </button>
              </div>
            </form>
          </div>

          {/* Right Editorial Pillar Card */}
          <div className="space-y-3 rounded-2xl border border-white/10 bg-[#111115]/90 p-5 lg:col-span-5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#D4AF37]">
              The RationWala Promise
            </p>
            {[
              {
                num: '01',
                icon: Store,
                title: 'Direct from Local Shops',
                desc: 'Real prices straight from trusted neighborhood shopkeepers.',
              },
              {
                num: '02',
                icon: Truck,
                title: 'Own Dedicated Riders',
                desc: 'Every shop dispatches with their own local delivery partner.',
              },
              {
                num: '03',
                icon: ShieldCheck,
                title: 'Doorstep OTP & COD',
                desc: 'Pay cash at the door and verify delivery with your 4-digit OTP.',
              },
            ].map((item) => {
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
        </div>
      </section>

      {/* Shop Directory */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#D4AF37]">
              Curated Storefronts
            </p>
            <h2 className="mt-1 font-serif text-2xl font-semibold text-[#F5F2EB] sm:text-3xl">
              Local Shops Near You
            </h2>
          </div>
          <span className="text-xs text-stone-400">{visibleShops.length} storefront(s)</span>
        </div>

        {/* Category Strip */}
        <div className="flex flex-wrap gap-2">
          {SHOP_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`rounded-full px-4 py-1.5 text-xs font-medium transition ${
                selectedCategory === cat
                  ? 'bg-[#D4AF37] font-semibold text-black'
                  : 'border border-white/10 bg-[#141417] text-stone-300 hover:border-[#D4AF37]/40 hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {error && (
          <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-48 animate-pulse rounded-2xl border border-white/10 bg-[#141417]"
              />
            ))}
          </div>
        ) : visibleShops.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/15 bg-[#141417] p-12 text-center">
            <Store className="mx-auto h-9 w-9 text-[#D4AF37]/70" />
            <p className="mt-3 font-serif text-lg text-[#F5F2EB]">
              No shops matched this search yet
            </p>
            <p className="mt-1 text-xs text-stone-400">
              Try resetting filters, or sign up as a shopkeeper to list your neighborhood store.
            </p>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {visibleShops.map((shop) => (
              <Link
                key={shop._id}
                to={`/shops/${shop._id}`}
                className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-white/10 bg-[#141417] p-5 transition duration-300 hover:-translate-y-1 hover:border-[#D4AF37]/50 hover:shadow-[0_12px_40px_-15px_rgba(212,175,55,0.25)]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-wider text-stone-300">
                      {shop.category}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                        shop.isOpen
                          ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
                          : 'border-red-500/30 bg-red-500/10 text-red-400'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          shop.isOpen ? 'bg-emerald-400' : 'bg-red-400'
                        }`}
                      />
                      {shop.isOpen ? 'Open' : 'Closed'}
                    </span>
                  </div>

                  <h3 className="mt-4 font-serif text-xl font-semibold text-[#F5F2EB] transition group-hover:text-[#D4AF37]">
                    {shop.name}
                  </h3>
                  <p className="mt-1.5 flex items-center gap-1.5 text-xs text-stone-400">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-[#D4AF37]/80" />
                    {shop.area}, {shop.pincode}
                  </p>
                </div>

                <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-4 text-xs text-stone-400">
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
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
