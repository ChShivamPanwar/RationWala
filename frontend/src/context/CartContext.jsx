import { createContext, useContext, useEffect, useState } from 'react';

const CART_KEY = 'rationwala_cart';
const EMPTY_CART = { shop: null, items: [] };

const CartContext = createContext(null);

function loadInitialCart() {
  try {
    const raw = localStorage.getItem(CART_KEY);
    return raw ? JSON.parse(raw) : EMPTY_CART;
  } catch {
    return EMPTY_CART;
  }
}

export function CartProvider({ children }) {
  const [cart, setCart] = useState(loadInitialCart);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
  }, [cart]);

  function openDrawer() {
    setDrawerOpen(true);
  }

  function closeDrawer() {
    setDrawerOpen(false);
  }

  function addToCart(product, shop) {
    const maxStock = product.stockQty;
    if (maxStock !== null && maxStock !== undefined && maxStock <= 0) {
      window.alert(`${product.name} is out of stock.`);
      return false;
    }

    // Enforce Single-Shop Cart Rule: each shop uses its own delivery man
    if (cart.shop && cart.shop._id !== shop._id && cart.items.length > 0) {
      const confirmed = window.confirm(
        `Your bag already has items from "${cart.shop.name}". Clear it and add from "${shop.name}" instead?`
      );
      if (!confirmed) return false;

      setCart({
        shop: { _id: shop._id, name: shop.name, deliveryFee: shop.deliveryFee, minOrder: shop.minOrder },
        items: [{ product, qty: 1 }],
      });
      return true;
    }

    const existing = cart.items.find((i) => i.product._id === product._id);
    const currentQty = existing ? existing.qty : 0;
    if (maxStock !== null && maxStock !== undefined && currentQty + 1 > maxStock) {
      window.alert(`Only ${maxStock} ${product.name} available in stock.`);
      return false;
    }

    setCart((prev) => {
      const found = prev.items.find((i) => i.product._id === product._id);
      const nextItems = found
        ? prev.items.map((i) =>
            i.product._id === product._id ? { product, qty: i.qty + 1 } : i
          )
        : [...prev.items, { product, qty: 1 }];

      return {
        shop: { _id: shop._id, name: shop.name, deliveryFee: shop.deliveryFee, minOrder: shop.minOrder },
        items: nextItems,
      };
    });
    return true;
  }

  function updateQty(productId, delta) {
    const target = cart.items.find((i) => i.product._id === productId);
    if (!target) return false;

    const maxStock = target.product.stockQty;
    if (
      delta > 0 &&
      maxStock !== null &&
      maxStock !== undefined &&
      target.qty + delta > maxStock
    ) {
      window.alert(`Only ${maxStock} ${target.product.name} available in stock.`);
      return false;
    }

    setCart((prev) => {
      const nextItems = prev.items
        .map((i) => (i.product._id === productId ? { ...i, qty: i.qty + delta } : i))
        .filter((i) => i.qty > 0);

      return nextItems.length === 0 ? EMPTY_CART : { ...prev, items: nextItems };
    });
    return true;
  }

  function clearCart() {
    setCart(EMPTY_CART);
  }

  const itemsCount = cart.items.reduce((sum, i) => sum + i.qty, 0);
  const itemsTotal = cart.items.reduce((sum, i) => sum + i.product.price * i.qty, 0);

  return (
    <CartContext.Provider
      value={{
        cart,
        drawerOpen,
        openDrawer,
        closeDrawer,
        addToCart,
        updateQty,
        clearCart,
        itemsCount,
        itemsTotal,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used inside a CartProvider');
  }
  return ctx;
}
