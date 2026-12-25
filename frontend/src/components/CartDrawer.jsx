import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext.jsx';
import ProductImage from './ProductImage.jsx';

export default function CartDrawer() {
  const { cart, drawerOpen, closeDrawer, updateQty, clearCart, itemsTotal } = useCart();
  const navigate = useNavigate();

  if (!drawerOpen) return null;

  const deliveryFee = cart.shop?.deliveryFee || 0;
  const minOrder = cart.shop?.minOrder || 0;
  const belowMin = itemsTotal < minOrder;
  const grandTotal = itemsTotal + deliveryFee;

  function goToCheckout() {
    closeDrawer();
    navigate('/cart');
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        onClick={closeDrawer}
        className="fixed inset-0 bg-black/70 backdrop-blur-sm transition-opacity"
      />

      {/* Drawer Panel */}
      <aside className="animate-slide-in relative z-10 flex h-full w-full max-w-md flex-col border-l border-white/10 bg-[#111114] text-[#F5F2EB] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-5">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#D4AF37]">
              Your Bag
            </p>
            <h2 className="font-serif text-xl font-semibold text-[#F5F2EB]">
              {cart.shop?.name || 'Shopping Bag'}
            </h2>
          </div>
          <button
            type="button"
            onClick={closeDrawer}
            aria-label="Close bag"
            className="rounded-full border border-white/10 p-2 text-stone-400 transition hover:border-white/25 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {!cart.shop || cart.items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full border border-white/10 bg-white/5 text-[#D4AF37]">
              <ShoppingBag className="h-7 w-7" />
            </div>
            <p className="mt-4 font-serif text-lg text-[#F5F2EB]">Your bag is empty</p>
            <p className="mt-1 text-xs text-stone-400">
              Select a local shop to add fresh groceries and essentials.
            </p>
            <button
              type="button"
              onClick={() => {
                closeDrawer();
                navigate('/');
              }}
              className="mt-6 rounded-full bg-[#D4AF37] px-6 py-2.5 text-xs font-semibold uppercase tracking-wider text-black transition hover:bg-[#E5C158]"
            >
              Explore Shops
            </button>
          </div>
        ) : (
          <>
            <div className="flex-1 space-y-3 overflow-y-auto px-6 py-5">
              {cart.items.map(({ product, qty }) => (
                <div
                  key={product._id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#18181D] p-3.5"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-white/10">
                      <ProductImage src={product.imageUrl} alt={product.name} />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#F5F2EB]">{product.name}</p>
                      <p className="text-xs text-stone-400">
                        {product.unit} • ₹{product.price}
                        {product.stockQty !== null && product.stockQty !== undefined
                          ? ` • Max ${product.stockQty}`
                          : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-col items-end gap-1.5">
                    <span className="text-sm font-semibold text-[#D4AF37]">
                      ₹{product.price * qty}
                    </span>
                    <div className="flex items-center gap-1 rounded-full border border-white/15 bg-black/40 px-1.5 py-0.5">
                      <button
                        type="button"
                        aria-label={`Decrease quantity of ${product.name}`}
                        onClick={() => updateQty(product._id, -1)}
                        className="flex h-8 w-8 items-center justify-center rounded-full text-stone-300 transition hover:text-white active:scale-95"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="min-w-4 text-center text-xs font-semibold">{qty}</span>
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
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t border-white/10 bg-[#0D0D10] px-6 py-5 space-y-3">
              {belowMin && (
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                  Add ₹{minOrder - itemsTotal} more for minimum order (₹{minOrder}).
                </div>
              )}

              <div className="space-y-1.5 text-xs text-stone-400">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span className="text-[#F5F2EB]">₹{itemsTotal}</span>
                </div>
                <div className="flex justify-between">
                  <span>Shop Rider Delivery</span>
                  <span className="text-[#F5F2EB]">
                    {deliveryFee > 0 ? `₹${deliveryFee}` : 'Complimentary'}
                  </span>
                </div>
                <div className="flex justify-between border-t border-white/10 pt-2 text-sm font-semibold text-[#F5F2EB]">
                  <span>Total (COD)</span>
                  <span className="text-[#D4AF37]">₹{grandTotal}</span>
                </div>
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={clearCart}
                  className="flex items-center justify-center rounded-full border border-white/15 px-3.5 py-2.5 text-xs text-stone-400 transition hover:border-red-500/40 hover:text-red-400"
                  title="Clear bag"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={goToCheckout}
                  className="flex flex-1 items-center justify-center gap-2 rounded-full bg-[#D4AF37] py-3 text-xs font-bold uppercase tracking-wider text-black transition hover:bg-[#E5C158]"
                >
                  <span>Checkout</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
