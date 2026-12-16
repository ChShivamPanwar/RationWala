import { ArrowLeft, MapPin, Minus, Phone, Plus, ShoppingCart } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { getErrorMessage } from '../api/client.js';
import { useCart } from '../context/CartContext.jsx';

export default function ShopPage() {
  const { shopId } = useParams();
  const { cart, addToCart, updateQty, itemsCount, itemsTotal } = useCart();

  const [shop, setShop] = useState(null);
  const [products, setProducts] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('All');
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
    return <p className="py-12 text-center text-sm text-slate-500">Loading shop menu...</p>;
  }

  if (error || !shop) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center text-sm text-red-700">
        {error || 'Shop not found'}
      </div>
    );
  }

  const categories = ['All', ...new Set(products.map((p) => p.category || 'General'))];
  const visibleProducts =
    selectedCategory === 'All'
      ? products
      : products.filter((p) => (p.category || 'General') === selectedCategory);

  function getQtyInCart(productId) {
    if (cart.shop?._id !== shop._id) return 0;
    return cart.items.find((i) => i.product._id === productId)?.qty || 0;
  }

  return (
    <div className="space-y-6 pb-20">
      <Link to="/" className="inline-flex items-center gap-1 text-sm font-medium text-emerald-700">
        <ArrowLeft className="h-4 w-4" />
        Back to all shops
      </Link>

      {/* Shop Header */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="rounded-lg bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
              {shop.category}
            </span>
            <h1 className="mt-2 text-2xl font-bold text-slate-900">{shop.name}</h1>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600">
              <MapPin className="h-4 w-4 text-slate-400" />
              {shop.address} ({shop.area}, {shop.pincode})
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600">
              <Phone className="h-4 w-4 text-slate-400" />
              {shop.phone}
            </p>
          </div>

          <div className="text-right">
            <span
              className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${
                shop.isOpen ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700'
              }`}
            >
              {shop.isOpen ? 'Open Now' : 'Currently Closed'}
            </span>
            <p className="mt-2 text-xs text-slate-500">
              Delivery Fee: {shop.deliveryFee > 0 ? `₹${shop.deliveryFee}` : 'Free'}
            </p>
            <p className="text-xs text-slate-500">Minimum Order: ₹{shop.minOrder || 0}</p>
          </div>
        </div>

        {!shop.isOpen && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
            This shop is currently closed and not accepting new orders.
          </div>
        )}
      </section>

      {/* Category Filter */}
      {products.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                selectedCategory === cat
                  ? 'bg-emerald-600 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      {/* Product Grid */}
      {visibleProducts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          No products listed in this category yet.
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {visibleProducts.map((product) => {
            const qty = getQtyInCart(product._id);
            const canOrder = shop.isOpen && product.inStock;

            return (
              <div
                key={product._id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div>
                  {product.imageUrl && (
                    <img
                      src={product.imageUrl}
                      alt={product.name}
                      className="mb-3 h-36 w-full rounded-xl object-cover"
                    />
                  )}
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs text-slate-400">{product.category || 'General'}</span>
                    {!product.inStock && (
                      <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">
                        Out of Stock
                      </span>
                    )}
                  </div>
                  <h3 className="mt-1 font-bold text-slate-900">{product.name}</h3>
                  <p className="text-xs text-slate-500">{product.unit}</p>
                </div>

                <div className="mt-4 flex items-center justify-between">
                  <span className="text-lg font-bold text-slate-900">₹{product.price}</span>

                  {qty > 0 ? (
                    <div className="flex items-center gap-2 rounded-xl border border-emerald-600 bg-emerald-50 px-2 py-1">
                      <button
                        type="button"
                        onClick={() => updateQty(product._id, -1)}
                        className="rounded p-1 text-emerald-700 hover:bg-emerald-100"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="min-w-4 text-center text-sm font-bold text-emerald-800">
                        {qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQty(product._id, 1)}
                        className="rounded p-1 text-emerald-700 hover:bg-emerald-100"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={!canOrder}
                      onClick={() => addToCart(product, shop)}
                      className="rounded-xl bg-emerald-600 px-4 py-1.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
                    >
                      {!shop.isOpen ? 'Closed' : !product.inStock ? 'Unavailable' : '+ Add'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Sticky Bottom Cart Bar */}
      {itemsCount > 0 && (
        <div className="fixed inset-x-0 bottom-4 z-20 mx-auto max-w-2xl px-4">
          <Link
            to="/cart"
            className="flex items-center justify-between rounded-2xl bg-emerald-700 px-5 py-3.5 text-white shadow-lg hover:bg-emerald-800"
          >
            <div className="flex items-center gap-2.5 text-sm">
              <ShoppingCart className="h-5 w-5" />
              <span>
                <strong>{itemsCount}</strong> item(s) • <strong>₹{itemsTotal}</strong>
              </span>
            </div>
            <span className="text-sm font-bold">Proceed to Cart →</span>
          </Link>
        </div>
      )}
    </div>
  );
}
