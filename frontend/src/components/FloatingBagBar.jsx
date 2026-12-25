import { ShoppingBag } from 'lucide-react';
import { useCart } from '../context/CartContext.jsx';

/**
 * Sticky floating bottom bag bar showing live item count, bag total, and shop name,
 * opening the slide-over CartDrawer in one tap.
 */
export default function FloatingBagBar({ shopId = null }) {
  const { cart, itemsCount, itemsTotal, openDrawer } = useCart();

  if (itemsCount <= 0 || !cart.shop) return null;
  if (shopId && cart.shop._id !== shopId) return null;

  return (
    <div className="fixed bottom-4 left-1/2 z-30 w-[94%] max-w-md -translate-x-1/2 sm:bottom-5 sm:w-[92%]">
      <button
        type="button"
        onClick={openDrawer}
        className="flex min-h-[52px] w-full items-center justify-between gap-2 rounded-full border border-[#D4AF37]/60 bg-[#141417]/95 px-4 py-3 text-sm shadow-2xl backdrop-blur-xl transition hover:border-[#D4AF37] active:scale-[0.99] sm:px-5"
      >
        <span className="flex min-w-0 items-center gap-2 font-semibold text-[#F5F2EB]">
          <ShoppingBag className="h-4 w-4 shrink-0 text-[#D4AF37]" />
          <span className="truncate">
            {itemsCount} item{itemsCount > 1 ? 's' : ''}
            {!shopId && cart.shop?.name ? ` • ${cart.shop.name}` : ' in bag'}
          </span>
        </span>
        <span className="shrink-0 font-bold text-[#D4AF37]">₹{itemsTotal} • View Bag →</span>
      </button>
    </div>
  );
}
