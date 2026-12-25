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
      <div className="space-y-6 animate-fade-up">
        <div className="h-4 w-36 animate-pulse rounded-full bg-[#141417]" />
        <div className="h-44 animate-pulse rounded-3xl border border-white/10 bg-[#141417]" />
        <div className="h-24 animate-pulse rounded-2xl border border-white/10 bg-[#141417]" />
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className="h-64 animate-pulse rounded-2xl border border-white/10 bg-[#141417]"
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

  // Build category counts cleanly for category chips & grouped sections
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

  // Group visible products by category so customers can browse effortlessly by aisle/category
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
    <div className="space-y-8 pb-24 animate-fade-up">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#D4AF37] transition hover:text-[#E5C158]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Nearby Shops
      </Link>

      {/* Editorial Shop Header */}
      <section className="rounded-3xl border border-white/10 bg-gradient-to-br from-[#16161B] to-[#101014] p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="rounded-full border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-3 py-0.5 text-[11px] font-semibold uppercase tracking-widest text-[#D4AF37]">
              {shop.category}
            </span>
            <h1 className="mt-3 font-serif text-3xl font-semibold text-[#F5F2EB] sm:text-4xl">
              {shop.name}
            </h1>
            <p className="mt-2 flex items-center gap-1.5 text-sm text-stone-400">
              <MapPin className="h-4 w-4 text-[#D4AF37]" />
              {shop.address} ({shop.area}, {shop.pincode})
            </p>
            <a
              href={`tel:${shop.phone}`}
              className="mt-1 inline-flex items-center gap-1.5 text-sm text-stone-300 hover:text-[#D4AF37]"
            >
              <Phone className="h-3.5 w-3.5 text-[#D4AF37]" />
              {shop.phone}
            </a>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#0A0A0B]/80 p-4 text-right">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
                shop.isOpen
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
                  : 'border-red-500/30 bg-red-500/10 text-red-400'
              }`}
            >
              {shop.isOpen ? 'Open for Orders' : 'Currently Closed'}
            </span>
            <p className="mt-2.5 text-xs text-stone-400">
              Delivery Fee:{' '}
              <strong className="text-[#F5F2EB]">
                {shop.deliveryFee > 0 ? `₹${shop.deliveryFee}` : 'Free'}
              </strong>
            </p>
            <p className="mt-0.5 text-xs text-stone-400">
              Minimum Order: <strong className="text-[#F5F2EB]">₹{shop.minOrder || 0}</strong>
            </p>
            <p className="mt-0.5 text-xs text-stone-400">
              Delivery Range:{' '}
              <strong className={deliveryEnabled ? 'text-[#D4AF37]' : 'text-red-400'}>
                {deliveryEnabled ? `Up to ${deliveryRadiusKm} km` : 'Paused'}
              </strong>
            </p>
          </div>
        </div>

        {!shop.isOpen && (
          <div className="mt-5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
            This store is currently closed and not accepting orders right now.
          </div>
        )}
        {shop.isOpen && !deliveryEnabled && (
          <div className="mt-5 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-200">
            This shopkeeper has paused home delivery right now.
          </div>
        )}
        {shop.isOpen && deliveryEnabled && outOfRange && (
          <div className="mt-5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
            You are {distanceKm} km away — {shop.name} only delivers within {deliveryRadiusKm} km.
          </div>
        )}
      </section>

      {/* In-Shop Search Bar & Category Pills */}
      {products.length > 0 && (
        <div className="space-y-4 rounded-2xl border border-white/10 bg-[#121216] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full sm:max-w-md">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-500" />
              <input
                type="text"
                placeholder={`Search items inside ${shop.name}...`}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label={`Search items inside ${shop.name}`}
                className="min-h-[42px] w-full rounded-full border border-white/10 bg-[#1A1A1F] py-2.5 pl-10 pr-10 text-xs text-[#F5F2EB] placeholder:text-stone-500 focus:border-[#D4AF37] focus:outline-none sm:text-sm"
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
              Showing <strong className="text-[#F5F2EB]">{visibleProducts.length}</strong> of{' '}
              {products.length} item(s)
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`min-h-[36px] rounded-full px-3.5 py-1.5 text-xs font-medium transition active:scale-[0.97] ${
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

      {/* Categorized Product Sections */}
      {groupedSections.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/15 bg-[#141417] p-10 text-center text-sm text-stone-400 sm:p-12">
          <p className="font-serif text-base text-[#F5F2EB]">
            {products.length === 0
              ? `${shop.name} hasn't added products yet.`
              : `No matching products found inside ${shop.name}.`}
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
        <div className="space-y-8">
          {groupedSections.map(([categoryName, items]) => (
            <section key={categoryName} className="space-y-4">
              <div className="flex items-center justify-between border-b border-white/10 pb-2">
                <h2 className="flex items-center gap-2 font-serif text-xl font-semibold text-[#F5F2EB]">
                  <Tag className="h-4 w-4 text-[#D4AF37]" />
                  <span>{categoryName}</span>
                </h2>
                <span className="text-xs text-stone-400">{items.length} item(s)</span>
              </div>

              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((product) => {
                  const qty = getQtyInCart(product._id);
                  const hasStockCap = product.stockQty !== null && product.stockQty !== undefined;
                  const soldOut = !product.inStock || (hasStockCap && product.stockQty <= 0);
                  const canOrder = shop.isOpen && !soldOut && !deliveryBlocked;
                  const atLimit = hasStockCap && qty >= product.stockQty;

                  return (
                    <div
                      key={product._id}
                      className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-white/10 bg-[#141417] transition duration-300 hover:border-[#D4AF37]/40"
                    >
                      <div>
                        <div className="relative aspect-[4/3] w-full overflow-hidden border-b border-white/10 bg-[#0D0D10]">
                          <ProductImage
                            src={product.imageUrl}
                            alt={product.name}
                            category={product.category || 'Essential'}
                            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                          />

                          {soldOut ? (
                            <span className="absolute right-3 top-3 rounded-full border border-red-500/40 bg-black/85 px-2.5 py-0.5 text-[11px] font-semibold text-red-400">
                              Out of Stock
                            </span>
                          ) : (
                            hasStockCap &&
                            product.stockQty <= 5 && (
                              <span className="absolute right-3 top-3 rounded-full border border-amber-500/40 bg-black/85 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300">
                                Only {product.stockQty} left
                              </span>
                            )
                          )}
                        </div>

                        <div className="p-4">
                          <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#D4AF37]/80">
                            {product.category || 'General'}
                          </span>
                          <h3 className="mt-1 font-serif text-lg font-semibold text-[#F5F2EB]">
                            {product.name}
                          </h3>
                          <p className="text-xs text-stone-400">
                            {product.unit}
                            {hasStockCap && !soldOut ? ` • ${product.stockQty} in stock` : ''}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between border-t border-white/5 px-4 py-3.5">
                        <span className="text-lg font-bold text-[#D4AF37]">₹{product.price}</span>

                        {qty > 0 ? (
                          <div className="flex items-center gap-1.5 rounded-full border border-[#D4AF37] bg-[#D4AF37]/10 px-1.5 py-1">
                            <button
                              type="button"
                              aria-label={`Decrease quantity of ${product.name}`}
                              onClick={() => updateQty(product._id, -1)}
                              className="flex h-8 w-8 items-center justify-center rounded-full text-[#D4AF37] transition hover:bg-[#D4AF37]/20 active:scale-95"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="min-w-5 text-center text-sm font-bold text-[#F5F2EB]">
                              {qty}
                            </span>
                            <button
                              type="button"
                              aria-label={`Increase quantity of ${product.name}`}
                              disabled={atLimit}
                              onClick={() => updateQty(product._id, 1)}
                              title={
                                atLimit ? `Only ${product.stockQty} available` : 'Increase quantity'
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
                            className="min-h-[38px] rounded-full bg-[#D4AF37] px-4 py-2 text-xs font-bold uppercase tracking-wider text-black transition hover:bg-[#E5C158] active:scale-95 disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-stone-500"
                          >
                            {!shop.isOpen
                              ? 'Closed'
                              : !deliveryEnabled
                                ? 'No Delivery'
                                : outOfRange
                                  ? 'Out of Range'
                                  : soldOut
                                    ? 'Sold Out'
                                    : '+ Add'}
                          </button>
                        )}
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
