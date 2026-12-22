import { ArrowLeft, MapPin, Minus, Phone, Plus, Search, ShoppingBag } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { getErrorMessage } from '../api/client.js';
import ProductImage from '../components/ProductImage.jsx';
import { useCart } from '../context/CartContext.jsx';

export default function ShopPage() {
  const { shopId } = useParams();
  const { cart, addToCart, updateQty, openDrawer, itemsCount, itemsTotal } = useCart();

  const [shop, setShop] = useState(null);
  const [products, setProducts] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    setError('');
    api
      .get(`/shops/${shopId}`)
      .then((res) => {
        setShop(res.data.shop);
        setProducts(res.data.products);
      })
      .catch((err) => setError(getErrorMessage(err, 'Could not load shop')))
      .finally(() => setLoading(false));
  }, [shopId]);

  if (loading) {
    return <p className="py-16 text-center text-sm text-stone-400">Loading storefront...</p>;
  }

  if (error || !shop) {
    return (
      <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-6 text-center text-sm text-red-300">
        {error || 'Shop not found'}
      </div>
    );
  }

  const categories = ['All', ...new Set(products.map((p) => p.category || 'General'))];
  const visibleProducts = products.filter((p) => {
    const matchesCategory =
      selectedCategory === 'All' || (p.category || 'General') === selectedCategory;
    const matchesSearch =
      !searchQuery.trim() || p.name.toLowerCase().includes(searchQuery.trim().toLowerCase());
    return matchesCategory && matchesSearch;
  });

  function getQtyInCart(productId) {
    if (cart.shop?._id !== shop._id) return 0;
    return cart.items.find((i) => i.product._id === productId)?.qty || 0;
  }

  return (
    <div className="space-y-8 pb-24 animate-fade-up">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#D4AF37] transition hover:text-[#E5C158]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Directory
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
          </div>
        </div>

        {!shop.isOpen && (
          <div className="mt-5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
            This store is currently closed and not accepting orders right now.
          </div>
        )}
      </section>

      {/* Filter & In-Shop Search */}
      {products.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-full px-4 py-1.5 text-xs font-medium transition ${
                  selectedCategory === cat
                    ? 'bg-[#D4AF37] font-semibold text-black'
                    : 'border border-white/10 bg-[#141417] text-stone-300 hover:border-[#D4AF37]/40'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-500" />
            <input
              type="text"
              placeholder="Search items in shop..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-full border border-white/10 bg-[#141417] py-2 pl-9 pr-4 text-xs text-[#F5F2EB] placeholder:text-stone-500 focus:border-[#D4AF37] focus:outline-none"
            />
          </div>
        </div>
      )}

      {/* Product Grid */}
      {visibleProducts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/15 bg-[#141417] p-12 text-center text-sm text-stone-400">
          No matching products found.
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {visibleProducts.map((product) => {
            const qty = getQtyInCart(product._id);
            const hasStockCap = product.stockQty !== null && product.stockQty !== undefined;
            const soldOut = !product.inStock || (hasStockCap && product.stockQty <= 0);
            const canOrder = shop.isOpen && !soldOut;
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
                    <div className="flex items-center gap-2 rounded-full border border-[#D4AF37] bg-[#D4AF37]/10 px-2.5 py-1">
                      <button
                        type="button"
                        onClick={() => updateQty(product._id, -1)}
                        className="rounded-full p-1 text-[#D4AF37] hover:bg-[#D4AF37]/20"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="min-w-4 text-center text-sm font-bold text-[#F5F2EB]">
                        {qty}
                      </span>
                      <button
                        type="button"
                        disabled={atLimit}
                        onClick={() => updateQty(product._id, 1)}
                        title={atLimit ? `Only ${product.stockQty} available` : 'Increase quantity'}
                        className="rounded-full p-1 text-[#D4AF37] hover:bg-[#D4AF37]/20 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={!canOrder}
                      onClick={() => addToCart(product, shop)}
                      className="rounded-full bg-[#D4AF37] px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-black transition hover:bg-[#E5C158] disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-stone-500"
                    >
                      {!shop.isOpen ? 'Closed' : soldOut ? 'Sold Out' : '+ Add'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Floating Glass Bag Bar */}
      {itemsCount > 0 && (
        <div className="fixed inset-x-0 bottom-5 z-20 mx-auto max-w-xl px-4">
          <button
            type="button"
            onClick={openDrawer}
            className="flex w-full items-center justify-between rounded-full border border-[#D4AF37]/50 bg-[#141417]/95 px-6 py-3.5 text-[#F5F2EB] shadow-[0_12px_40px_rgba(0,0,0,0.8)] backdrop-blur-xl transition hover:border-[#D4AF37]"
          >
            <div className="flex items-center gap-3 text-sm">
              <ShoppingBag className="h-5 w-5 text-[#D4AF37]" />
              <span>
                <strong>{itemsCount}</strong> item(s) •{' '}
                <strong className="text-[#D4AF37]">₹{itemsTotal}</strong>
              </span>
            </div>
            <span className="text-xs font-bold uppercase tracking-wider text-[#D4AF37]">
              View Bag →
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
