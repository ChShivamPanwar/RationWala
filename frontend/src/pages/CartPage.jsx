import { Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api, { getErrorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';

export default function CartPage() {
  const { user } = useAuth();
  const { cart, updateQty, clearCart, itemsTotal } = useCart();
  const navigate = useNavigate();

  const [address, setAddress] = useState({
    street: user?.address?.street || '',
    landmark: user?.address?.landmark || '',
    area: user?.address?.area || '',
    pincode: user?.address?.pincode || '',
    phone: user?.phone || '',
  });
  const [error, setError] = useState('');
  const [placing, setPlacing] = useState(false);

  if (!cart.shop || cart.items.length === 0) {
    return (
      <div className="mx-auto mt-10 max-w-lg rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
        <ShoppingBag className="mx-auto h-10 w-10 text-slate-400" />
        <h1 className="mt-3 text-xl font-bold text-slate-900">Your cart is empty</h1>
        <p className="mt-1 text-sm text-slate-500">
          Pick a local shop near you to add groceries or daily essentials.
        </p>
        <Link
          to="/"
          className="mt-5 inline-block rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
        >
          Browse Local Shops
        </Link>
      </div>
    );
  }

  const deliveryFee = cart.shop.deliveryFee || 0;
  const minOrder = cart.shop.minOrder || 0;
  const belowMinOrder = itemsTotal < minOrder;
  const grandTotal = itemsTotal + deliveryFee;

  async function handlePlaceOrder(e) {
    e.preventDefault();
    if (!user) {
      navigate('/login');
      return;
    }

    setError('');
    setPlacing(true);
    try {
      await api.post('/orders', {
        shopId: cart.shop._id,
        items: cart.items.map((i) => ({ productId: i.product._id, qty: i.qty })),
        address,
        paymentMethod: 'COD',
      });
      clearCart();
      navigate('/orders');
    } catch (err) {
      setError(getErrorMessage(err, 'Could not place order'));
    } finally {
      setPlacing(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Left: Cart Items */}
      <section className="space-y-4 lg:col-span-7">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Your Cart</h1>
            <p className="text-sm text-slate-500">
              Ordering from <strong className="text-slate-700">{cart.shop.name}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={clearCart}
            className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear Cart
          </button>
        </div>

        <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
          {cart.items.map(({ product, qty }) => (
            <div key={product._id} className="flex items-center justify-between gap-3 p-4">
              <div>
                <h3 className="font-semibold text-slate-900">{product.name}</h3>
                <p className="text-xs text-slate-500">
                  {product.unit} • ₹{product.price} each
                </p>
              </div>

              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2 rounded-xl border border-slate-200 px-2 py-1">
                  <button
                    type="button"
                    onClick={() => updateQty(product._id, -1)}
                    className="rounded p-1 text-slate-600 hover:bg-slate-100"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="min-w-4 text-center text-sm font-bold">{qty}</span>
                  <button
                    type="button"
                    onClick={() => updateQty(product._id, 1)}
                    className="rounded p-1 text-slate-600 hover:bg-slate-100"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
                <span className="w-16 text-right font-bold text-slate-900">
                  ₹{product.price * qty}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Right: Landmark Delivery Form + Bill Summary */}
      <section className="lg:col-span-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900">Delivery Details (COD)</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Include a clear nearby landmark so the shop&apos;s delivery rider reaches you quickly.
          </p>

          {error && (
            <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          )}

          {belowMinOrder && (
            <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              Add ₹{minOrder - itemsTotal} more to meet {cart.shop.name}&apos;s ₹{minOrder} minimum order.
            </div>
          )}

          <form onSubmit={handlePlaceOrder} className="mt-4 space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                House / Street / Mohalla *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. House 45, Lane 3, Shastri Nagar"
                value={address.street}
                onChange={(e) => setAddress((a) => ({ ...a, street: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Famous Landmark *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Near Hanuman Mandir / Behind Water Tank"
                value={address.landmark}
                onChange={(e) => setAddress((a) => ({ ...a, landmark: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Area</label>
                <input
                  type="text"
                  placeholder="Town / Colony"
                  value={address.area}
                  onChange={(e) => setAddress((a) => ({ ...a, area: e.target.value }))}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Pincode</label>
                <input
                  type="text"
                  maxLength={6}
                  placeholder="6-digit code"
                  value={address.pincode}
                  onChange={(e) => setAddress((a) => ({ ...a, pincode: e.target.value }))}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Active Delivery Phone *
              </label>
              <input
                type="tel"
                required
                maxLength={10}
                placeholder="10-digit mobile number"
                value={address.phone}
                onChange={(e) => setAddress((a) => ({ ...a, phone: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div className="space-y-1.5 border-t border-slate-100 pt-3 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Items Total</span>
                <span>₹{itemsTotal}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Delivery Fee</span>
                <span>{deliveryFee > 0 ? `₹${deliveryFee}` : 'Free'}</span>
              </div>
              <div className="flex justify-between text-base font-bold text-slate-900">
                <span>Total (Cash on Delivery)</span>
                <span>₹{grandTotal}</span>
              </div>
            </div>

            {user ? (
              <button
                type="submit"
                disabled={placing || belowMinOrder}
                className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {placing ? 'Placing Order...' : `Place COD Order • ₹${grandTotal}`}
              </button>
            ) : (
              <Link
                to="/login"
                className="block w-full rounded-xl bg-emerald-600 py-3 text-center text-sm font-semibold text-white hover:bg-emerald-700"
              >
                Login as Customer to Place Order
              </Link>
            )}
          </form>
        </div>
      </section>
    </div>
  );
}
