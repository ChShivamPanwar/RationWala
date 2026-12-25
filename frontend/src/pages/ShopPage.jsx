import { ArrowLeft, MapPin, Minus, Phone, Plus, RefreshCw, Search, Tag, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { getErrorMessage } from '../api/client.js';
import FloatingBagBar from '../components/FloatingBagBar.jsx';
import ProductImage from '../components/ProductImage.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useLocation } from '../context/LocationContext.jsx';

function computeDistanceKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 100) / 100;
}

export default function ShopPage() {
  const { shopId } = useParams();
  const { cart, addToCart, updateQty } = useCart();
  const { coords } = useLocation();

  const [shop, setShop] = useState(null);
  const [products, setProducts] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadShop = useCallback(() => {
    setLoading(true);
    setError('');
    api
      .get(`/shops/${shopId}`)
      .then((res) => {
        setShop(res.data.shop);
        setProducts(res.data.products || []);
      })
      .catch((err) => setError(getErrorMessage(err, 'Could not load shop')))
      .finally(() => setLoading(false));
  }, [shopId]);

  useEffect(() => {
    loadShop();
  }, [loadShop]);

  if (loading) {
    return (
      <div className="space-y-5 animate-fade-up">
        <div className="h-4 w-32 animate-pulse rounded-full bg-[#141417]" />
        <div className="h-44 animate-pulse rounded-3xl border border-white/10 bg-[#141417]" />
        <div className="h-20 animate-pulse rounded-2xl border border-white/10 bg-[#141417]" />
        <div className="grid gap-3.5 sm:grid-cols-2">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-32 animate-pulse rounded-2xl border border-white/10 bg-[#141417]"
            />
          ))}
        </div>
      </div>
    );
  }

  if (error || !shop) {
    return (
      <div className="space-y-4 rounded-2xl border border-red-500/30 bg-red-500/10 p-6 text-center text-sm text-red-300">
        <p>{error || 'Shop not found'}</p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={loadShop}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#D4AF37] px-5 py-2 text-xs font-bold uppercase tracking-wider text-black hover:bg-[#E5C158]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
          <Link
            to="/"
            className="inline-flex min-h-[38px] items-center rounded-full border border-white/15 px-5 py-2 text-xs font-semibold text-stone-200 hover:border-white/30"
          >
            Back to Shops
          </Link>
        </div>
      </div>
    );
  }

  const categoryCounts = products.reduce((acc, p) => {
    const cat = p.category?.trim() || 'General';
    acc[cat] = (acc[cat] || 0) + 1;
    return acc;
  }, {});
  const categories = ['All', ...Object.keys(categoryCounts).sort()];

  const q = searchQuery.trim().toLowerCase();
  const visibleProducts = products.filter((p) => {
    const cat = p.category?.trim() || 'General';
    const matchesCategory = selectedCategory === 'All' || cat === selectedCategory;
    const matchesSearch =
      !q ||
      p.name.toLowerCase().includes(q) ||
      cat.toLowerCase().includes(q) ||
      (p.unit || '').toLowerCase().includes(q);
    return matchesCategory && matchesSearch;
  });

  const groupedSections = Object.entries(
    visibleProducts.reduce((groups, product) => {
      const cat = product.category?.trim() || 'General';
      if (!groups[cat]) groups[cat] = [];
      groups[cat].push(product);
      return groups;
    }, {})
  ).sort(([a], [b]) => a.localeCompare(b));

  function getQtyInCart(productId) {
    if (cart.shop?._id !== shop._id) return 0;
    return cart.items.find((i) => i.product._id === productId)?.qty || 0;
  }

  const deliveryEnabled = shop.deliveryEnabled !== false;
  const deliveryRadiusKm = shop.deliveryRadiusKm ?? 10;
  const shopCoords =
    Array.isArray(shop.location?.coordinates) && shop.location.coordinates.length === 2
      ? { lat: shop.location.coordinates[1], lng: shop.location.coordinates[0] }
      : null;
  const distanceKm =
    coords && shopCoords
      ? computeDistanceKm(coords.lat, coords.lng, shopCoords.lat, shopCoords.lng)
      : null;
  const outOfRange = distanceKm !== null && distanceKm > deliveryRadiusKm;
  const deliveryBlocked = !deliveryEnabled || outOfRange;

  return (
    <div className="space-y-6 pb-24 animate-fade-up">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#D4AF37] transition hover:text-[#E5C158]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        All Shops
      </Link>

      {/* Compact Shop Header with Optional Storefront Banner */}
      <section className="overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-[#16161B] to-[#101014]">
        {shop.bannerUrl && (
          <div className="relative h-36 w-full overflow-hidden border-b border-white/10 sm:h-52">
            <ProductImage
              src={shop.bannerUrl}
              alt={`${shop.name} storefront`}
              category={shop.category}
              className="h-full w-full object-cover"
            />
          </div>
        )}

        <div className="p-4 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#D4AF37]">
                  {shop.category}
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                    shop.isOpen
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
                      : 'border-red-500/30 bg-red-500/10 text-red-400'
                  }`}
                >
                  {shop.isOpen ? 'Open' : 'Closed'}
                </span>
              </div>

              <h1 className="mt-2 font-serif text-2xl font-semibold text-[#F5F2EB] sm:text-3xl">
                {shop.name}
              </h1>

              <p className="mt-1 flex items-center gap-1.5 text-xs text-stone-400 sm:text-sm">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-[#D4AF37]" />
                <span>
                  {shop.area}, {shop.pincode}
                </span>
              </p>
            </div>

            <a
              href={`tel:${shop.phone}`}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-white/15 bg-[#1A1A1F] px-3.5 py-1.5 text-xs font-medium text-stone-200 transition hover:border-[#D4AF37]/50 hover:text-[#D4AF37]"
            >
              <Phone className="h-3.5 w-3.5 text-[#D4AF37]" />
              {shop.phone}
            </a>
          </div>

          <div className="mt-4 flex flex-wrap gap-2 text-xs text-stone-300">
            <span className="rounded-full border border-white/10 bg-[#0A0A0B]/70 px-3 py-1">
              Delivery: <strong>{shop.deliveryFee > 0 ? `₹${shop.deliveryFee}` : 'Free'}</strong>
            </span>
            <span className="rounded-full border border-white/10 bg-[#0A0A0B]/70 px-3 py-1">
              Min: <strong>₹{shop.minOrder || 0}</strong>
            </span>
            <span className="rounded-full border border-white/10 bg-[#0A0A0B]/70 px-3 py-1">
              Range:{' '}
              <strong className={deliveryEnabled ? 'text-[#D4AF37]' : 'text-red-400'}>
                {deliveryEnabled ? `${deliveryRadiusKm} km` : 'Paused'}
              </strong>
            </span>
          </div>

          {!shop.isOpen && (
            <div className="mt-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-200">
              Store currently closed.
            </div>
          )}
          {shop.isOpen && !deliveryEnabled && (
            <div className="mt-3 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2 text-xs text-red-200">
              Home delivery paused by shop.
            </div>
          )}
          {shop.isOpen && deliveryEnabled && outOfRange && (
            <div className="mt-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-200">
              {distanceKm} km away — delivers up to {deliveryRadiusKm} km.
            </div>
          )}
        </div>
      </section>

      {/* In-Shop Search Bar & Category Pills */}
      {products.length > 0 && (
        <div className="space-y-3 rounded-2xl border border-white/10 bg-[#121216] p-3.5 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="relative w-full sm:max-w-md">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-500" />
              <input
                type="text"
                placeholder={`Search in ${shop.name}...`}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label={`Search items inside ${shop.name}`}
                className="min-h-[40px] w-full rounded-full border border-white/10 bg-[#1A1A1F] py-2 pl-10 pr-10 text-xs text-[#F5F2EB] placeholder:text-stone-500 focus:border-[#D4AF37] focus:outline-none sm:text-sm"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Clear product search"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-stone-400 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <span className="text-xs text-stone-400">
              {visibleProducts.length}/{products.length} items
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`min-h-[34px] rounded-full px-3 py-1 text-xs font-medium transition active:scale-[0.97] ${
                  selectedCategory === cat
                    ? 'bg-[#D4AF37] font-semibold text-black'
                    : 'border border-white/10 bg-[#18181D] text-stone-300 hover:border-[#D4AF37]/40 hover:text-white'
                }`}
              >
                {cat}{' '}
                <span className={selectedCategory === cat ? 'text-black/70' : 'text-stone-500'}>
                  ({cat === 'All' ? products.length : categoryCounts[cat]})
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Minimal Photo-Left / Details-Right Product Cards */}
      {groupedSections.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/15 bg-[#141417] p-10 text-center text-sm text-stone-400">
          <p className="font-serif text-base text-[#F5F2EB]">
            {products.length === 0
              ? `${shop.name} hasn't added items yet.`
              : 'No matching items found.'}
          </p>
          {(searchQuery || selectedCategory !== 'All') && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('All');
              }}
              className="mt-4 min-h-[38px] rounded-full bg-[#D4AF37] px-5 py-2 text-xs font-bold uppercase tracking-wider text-black hover:bg-[#E5C158]"
            >
              Show All Items
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {groupedSections.map(([categoryName, items]) => (
            <section key={categoryName} className="space-y-3">
              <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
                <h2 className="flex items-center gap-2 font-serif text-lg font-semibold text-[#F5F2EB] sm:text-xl">
                  <Tag className="h-4 w-4 text-[#D4AF37]" />
                  <span>{categoryName}</span>
                </h2>
                <span className="text-xs text-stone-400">{items.length}</span>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {items.map((product) => {
                  const qty = getQtyInCart(product._id);
                  const hasStockCap = product.stockQty !== null && product.stockQty !== undefined;
                  const soldOut = !product.inStock || (hasStockCap && product.stockQty <= 0);
                  const canOrder = shop.isOpen && !soldOut && !deliveryBlocked;
                  const atLimit = hasStockCap && qty >= product.stockQty;

                  return (
                    <div
                      key={product._id}
                      className="group flex items-stretch gap-3 overflow-hidden rounded-2xl border border-white/10 bg-[#141417] p-2.5 transition duration-200 hover:border-[#D4AF37]/40 sm:gap-3.5 sm:p-3"
                    >
                      {/* LEFT: Crisp Product Photo */}
                      <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-[#0D0D10] sm:h-28 sm:w-28">
                        <ProductImage
                          src={product.imageUrl}
                          alt={product.name}
                          category={product.category || 'Item'}
                          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                        />

                        {soldOut ? (
                          <span className="absolute bottom-1.5 left-1.5 rounded-full bg-black/85 px-2 py-0.5 text-[10px] font-semibold text-red-400">
                            Sold out
                          </span>
                        ) : (
                          hasStockCap &&
                          product.stockQty <= 5 && (
                            <span className="absolute bottom-1.5 left-1.5 rounded-full bg-black/85 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                              {product.stockQty} left
                            </span>
                          )
                        )}
                      </div>

                      {/* RIGHT: Short Details & Price / Add */}
                      <div className="flex min-w-0 flex-1 flex-col justify-between py-0.5">
                        <div>
                          <h3 className="line-clamp-2 font-serif text-base font-semibold leading-snug text-[#F5F2EB]">
                            {product.name}
                          </h3>
                          <p className="mt-0.5 truncate text-xs text-stone-400">
                            {product.unit}
                            {hasStockCap && !soldOut ? ` • ${product.stockQty} left` : ''}
                          </p>
                        </div>

                        <div className="mt-2 flex items-center justify-between gap-2">
                          <span className="text-base font-bold text-[#D4AF37] sm:text-lg">
                            ₹{product.price}
                          </span>

                          {qty > 0 ? (
                            <div className="flex items-center gap-1 rounded-full border border-[#D4AF37] bg-[#D4AF37]/10 px-1 py-0.5">
                              <button
                                type="button"
                                aria-label={`Decrease quantity of ${product.name}`}
                                onClick={() => updateQty(product._id, -1)}
                                className="flex h-8 w-8 items-center justify-center rounded-full text-[#D4AF37] transition hover:bg-[#D4AF37]/20 active:scale-95"
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </button>
                              <span className="min-w-4 text-center text-sm font-bold text-[#F5F2EB]">
                                {qty}
                              </span>
                              <button
                                type="button"
                                aria-label={`Increase quantity of ${product.name}`}
                                disabled={atLimit}
                                onClick={() => updateQty(product._id, 1)}
                                title={
                                  atLimit
                                    ? `Only ${product.stockQty} available`
                                    : 'Increase quantity'
                                }
                                className="flex h-8 w-8 items-center justify-center rounded-full text-[#D4AF37] transition hover:bg-[#D4AF37]/20 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={!canOrder}
                              onClick={() => addToCart(product, shop)}
                              className="min-h-[36px] rounded-full bg-[#D4AF37] px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider text-black transition hover:bg-[#E5C158] active:scale-95 disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-stone-500"
                            >
                              {!shop.isOpen
                                ? 'Closed'
                                : !deliveryEnabled
                                  ? 'Paused'
                                  : outOfRange
                                    ? 'Far'
                                    : soldOut
                                      ? 'Sold Out'
                                      : '+ Add'}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Floating Mobile & Desktop Bag Bar */}
      <FloatingBagBar shopId={shop._id} />
    </div>
  );
}
