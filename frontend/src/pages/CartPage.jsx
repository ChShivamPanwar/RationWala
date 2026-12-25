import { Minus, Navigation, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api, { getErrorMessage } from '../api/client.js';
import ProductImage from '../components/ProductImage.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useLocation } from '../context/LocationContext.jsx';

const INPUT_CLASS =
  'w-full rounded-xl border border-white/10 bg-[#1A1A1F] px-3.5 py-2.5 text-sm text-[#F5F2EB] placeholder:text-stone-500 focus:border-[#D4AF37] focus:outline-none';

export default function CartPage() {
  const { user } = useAuth();
  const { cart, updateQty, clearCart, itemsTotal } = useCart();
  const { coords, refreshLocation } = useLocation();
  const navigate = useNavigate();

  const [address, setAddress] = useState({
    street: user?.address?.street || '',
    landmark: user?.address?.landmark || '',
    area: user?.address?.area || '',
    pincode: user?.address?.pincode || '',
    phone: user?.phone || '',
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState('');
  const [placing, setPlacing] = useState(false);

  useEffect(() => {
    if (!user) return;
    setAddress((prev) => ({
      street: prev.street || user.address?.street || '',
      landmark: prev.landmark || user.address?.landmark || '',
      area: prev.area || user.address?.area || '',
      pincode: prev.pincode || user.address?.pincode || '',
      phone: prev.phone || user.phone || '',
    }));
  }, [user]);

  if (!cart.shop || cart.items.length === 0) {
    return (
      <div className="mx-auto mt-10 max-w-lg rounded-3xl border border-dashed border-white/15 bg-[#141417] p-12 text-center animate-fade-up">
        <ShoppingBag className="mx-auto h-10 w-10 text-[#D4AF37]/80" />
        <h1 className="mt-4 font-serif text-2xl font-semibold text-[#F5F2EB]">
          Your bag is empty
        </h1>
        <p className="mt-1.5 text-sm text-stone-400">
          Pick a local shop near you to add groceries or daily essentials.
        </p>
        <Link
          to="/"
          className="mt-6 inline-block rounded-full bg-[#D4AF37] px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-black transition hover:bg-[#E5C158]"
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

  function updateField(field, value) {
    setAddress((a) => ({ ...a, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: '' }));
    }
  }

  function validateCheckoutFields() {
    const nextErrors = {};
    if (address.street.trim().length < 3) {
      nextErrors.street = 'Enter your house number, street, or mohalla';
    }
    if (address.landmark.trim().length < 3) {
      nextErrors.landmark = 'Add a nearby landmark so the rider reaches you on time';
    }
    const cleanPin = address.pincode.trim();
    if (cleanPin && !/^[0-9]{6}$/.test(cleanPin)) {
      nextErrors.pincode = 'Pincode must be 6 digits';
    }
    if (!/^[0-9]{10}$/.test(address.phone.trim())) {
      nextErrors.phone = 'Enter a valid 10-digit mobile number';
    }
    setFieldErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  async function handlePlaceOrder(e) {
    e.preventDefault();
    if (!user) {
      navigate('/login');
      return;
    }

    if (!validateCheckoutFields()) {
      setError('Please fix the highlighted delivery details below.');
      return;
    }

    setError('');
    setPlacing(true);
    try {
      await api.post('/orders', {
        shopId: cart.shop._id,
        items: cart.items.map((i) => ({ productId: i.product._id, qty: i.qty })),
        address: {
          ...address,
          street: address.street.trim(),
          landmark: address.landmark.trim(),
          area: address.area.trim(),
          pincode: address.pincode.trim(),
          phone: address.phone.trim(),
        },
        paymentMethod: 'COD',
        ...(coords ? { customerLocation: { lat: coords.lat, lng: coords.lng } } : {}),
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
    <div className="grid gap-8 lg:grid-cols-12 animate-fade-up">
      {/* Left: Cart Items */}
      <section className="space-y-4 lg:col-span-7">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#D4AF37]">
              Checkout Review
            </p>
            <h1 className="mt-1 font-serif text-3xl font-semibold text-[#F5F2EB]">Your Bag</h1>
            <p className="text-sm text-stone-400">
              Ordering from <strong className="text-[#F5F2EB]">{cart.shop.name}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={clearCart}
            className="flex items-center gap-1.5 rounded-full border border-white/10 px-3 py-1.5 text-xs font-medium text-red-400 transition hover:border-red-500/40 hover:bg-red-500/10"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear Bag
          </button>
        </div>

        <div className="divide-y divide-white/10 rounded-2xl border border-white/10 bg-[#141417]">
          {cart.items.map(({ product, qty }) => (
            <div key={product._id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-white/10">
                  <ProductImage src={product.imageUrl} alt={product.name} />
                </div>
                <div className="min-w-0">
                  <h3 className="truncate font-medium text-[#F5F2EB]">{product.name}</h3>
                  <p className="text-xs text-stone-400">
                    {product.unit} • ₹{product.price} each
                    {product.stockQty !== null && product.stockQty !== undefined
                      ? ` • Max ${product.stockQty}`
                      : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1 rounded-full border border-white/15 bg-black/40 px-1.5 py-0.5">
                  <button
                    type="button"
                    aria-label={`Decrease quantity of ${product.name}`}
                    onClick={() => updateQty(product._id, -1)}
                    className="flex h-8 w-8 items-center justify-center rounded-full text-stone-300 transition hover:text-white active:scale-95"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="min-w-5 text-center text-sm font-bold text-[#F5F2EB]">
                    {qty}
                  </span>
                  <button
                    type="button"
                    aria-label={`Increase quantity of ${product.name}`}
                    disabled={
                      product.stockQty !== null &&
                      product.stockQty !== undefined &&
                      qty >= product.stockQty
                    }
                    onClick={() => updateQty(product._id, 1)}
                    className="flex h-8 w-8 items-center justify-center rounded-full text-stone-300 transition hover:text-white active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
                <span className="min-w-14 text-right font-semibold text-[#D4AF37]">
                  ₹{product.price * qty}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Right: Landmark Delivery Form + Bill Summary */}
      <section className="lg:col-span-5">
        <div className="rounded-3xl border border-white/10 bg-[#141417] p-6">
          <h2 className="font-serif text-xl font-semibold text-[#F5F2EB]">
            Delivery Address (COD)
          </h2>
          <p className="mt-1 text-xs text-stone-400">
            Include a clear nearby landmark so the shop&apos;s delivery rider reaches you on time.
          </p>

          <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#1A1A1F] px-3 py-2 text-xs">
            <span className="flex items-center gap-1.5 text-stone-300">
              <Navigation className="h-3.5 w-3.5 text-[#D4AF37]" />
              {coords
                ? `GPS pin attached (${coords.lat.toFixed(3)}, ${coords.lng.toFixed(3)})`
                : 'Attach GPS pin for live rider ETA'}
            </span>
            <button
              type="button"
              onClick={() => refreshLocation()}
              className="rounded-full border border-[#D4AF37]/40 px-2.5 py-0.5 text-[11px] font-semibold text-[#D4AF37] hover:bg-[#D4AF37] hover:text-black"
            >
              {coords ? 'Update' : 'Detect'}
            </button>
          </div>

          {error && (
            <div className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
              {error}
            </div>
          )}

          {belowMinOrder && (
            <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
              Add ₹{minOrder - itemsTotal} more to meet {cart.shop.name}&apos;s ₹{minOrder} minimum
              order.
            </div>
          )}

          <form noValidate onSubmit={handlePlaceOrder} className="mt-5 space-y-3.5">
            <div>
              <label className="mb-1 block text-xs font-medium text-stone-300">
                House / Street / Mohalla *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. House 45, Lane 3, Shastri Nagar"
                value={address.street}
                aria-invalid={Boolean(fieldErrors.street)}
                onChange={(e) => updateField('street', e.target.value)}
                className={`${INPUT_CLASS} ${fieldErrors.street ? 'border-red-500/60' : ''}`}
              />
              {fieldErrors.street && (
                <p role="alert" className="mt-1 text-xs text-red-300">
                  {fieldErrors.street}
                </p>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-stone-300">
                Famous Landmark *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Near Hanuman Mandir / Behind Water Tank"
                value={address.landmark}
                aria-invalid={Boolean(fieldErrors.landmark)}
                onChange={(e) => updateField('landmark', e.target.value)}
                className={`${INPUT_CLASS} ${fieldErrors.landmark ? 'border-red-500/60' : ''}`}
              />
              {fieldErrors.landmark && (
                <p role="alert" className="mt-1 text-xs text-red-300">
                  {fieldErrors.landmark}
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-medium text-stone-300">Area</label>
                <input
                  type="text"
                  placeholder="Town / Colony"
                  value={address.area}
                  onChange={(e) => updateField('area', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-stone-300">Pincode</label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="6-digit code"
                  value={address.pincode}
                  aria-invalid={Boolean(fieldErrors.pincode)}
                  onChange={(e) => updateField('pincode', e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className={`${INPUT_CLASS} ${fieldErrors.pincode ? 'border-red-500/60' : ''}`}
                />
                {fieldErrors.pincode && (
                  <p role="alert" className="mt-1 text-xs text-red-300">
                    {fieldErrors.pincode}
                  </p>
                )}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-stone-300">
                Active Delivery Phone *
              </label>
              <input
                type="tel"
                inputMode="numeric"
                required
                maxLength={10}
                placeholder="10-digit mobile number"
                value={address.phone}
                aria-invalid={Boolean(fieldErrors.phone)}
                onChange={(e) => updateField('phone', e.target.value.replace(/\D/g, '').slice(0, 10))}
                className={`${INPUT_CLASS} ${fieldErrors.phone ? 'border-red-500/60' : ''}`}
              />
              {fieldErrors.phone && (
                <p role="alert" className="mt-1 text-xs text-red-300">
                  {fieldErrors.phone}
                </p>
              )}
            </div>

            <div className="space-y-2 border-t border-white/10 pt-4 text-sm">
              <div className="flex justify-between text-stone-400">
                <span>Items Total</span>
                <span className="text-[#F5F2EB]">₹{itemsTotal}</span>
              </div>
              <div className="flex justify-between text-stone-400">
                <span>Delivery Fee</span>
                <span className="text-[#F5F2EB]">
                  {deliveryFee > 0 ? `₹${deliveryFee}` : 'Free'}
                </span>
              </div>
              <div className="flex justify-between text-base font-bold text-[#F5F2EB]">
                <span>Total (Cash on Delivery)</span>
                <span className="text-[#D4AF37]">₹{grandTotal}</span>
              </div>
            </div>

            {user ? (
              <button
                type="submit"
                disabled={placing || belowMinOrder}
                className="w-full rounded-full bg-[#D4AF37] py-3 text-xs font-bold uppercase tracking-wider text-black transition hover:bg-[#E5C158] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {placing ? 'Placing Order...' : `Place COD Order • ₹${grandTotal}`}
              </button>
            ) : (
              <Link
                to="/login"
                className="block w-full rounded-full bg-[#D4AF37] py-3 text-center text-xs font-bold uppercase tracking-wider text-black transition hover:bg-[#E5C158]"
              >
                Sign In as Customer to Place Order
              </Link>
            )}
          </form>
        </div>
      </section>
    </div>
  );
}
