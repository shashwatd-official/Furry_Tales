import { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { useAuth } from './AuthContext';

const CartContext = createContext(null);

const CART_KEY_PREFIX = 'furrytales_cart_v1_';

function getCartKey(userId) {
  return `${CART_KEY_PREFIX}${userId}`;
}

/**
 * Load cart from localStorage. Returns [{ productId, quantity }].
 * Sanitizes: removes invalid entries, deduplicates.
 */
function loadCart(userId) {
  if (!userId) return [];
  try {
    const raw = localStorage.getItem(getCartKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set();
    return parsed.filter((item) => {
      if (!item || typeof item.productId !== 'string' || !Number.isInteger(item.quantity) || item.quantity < 1) {
        return false;
      }
      if (seen.has(item.productId)) return false;
      seen.add(item.productId);
      return true;
    });
  } catch {
    return [];
  }
}

function saveCart(userId, cart) {
  if (!userId) return;
  try {
    localStorage.setItem(getCartKey(userId), JSON.stringify(cart));
  } catch {
    // localStorage full or unavailable
  }
}

export function CartProvider({ children }) {
  const { user } = useAuth();
  const userId = user?.id;
  const [cart, setCart] = useState([]);

  // Load cart when user changes
  useEffect(() => {
    setCart(loadCart(userId));
  }, [userId]);

  // Save cart whenever it changes
  useEffect(() => {
    saveCart(userId, cart);
  }, [userId, cart]);

  // Listen for storage events (multi-tab sync)
  useEffect(() => {
    if (!userId) return;
    const key = getCartKey(userId);
    const handler = (e) => {
      if (e.key === key) {
        setCart(loadCart(userId));
      }
    };
    window.addEventListener('storage', handler);
    return () => window.removeEventListener('storage', handler);
  }, [userId]);

  const addToCart = useCallback((productId, quantity = 1) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.productId === productId);
      if (existing) {
        return prev.map((item) =>
          item.productId === productId
            ? { ...item, quantity: Math.min(item.quantity + quantity, 20) }
            : item
        );
      }
      return [...prev, { productId, quantity: Math.min(quantity, 20) }];
    });
  }, []);

  const updateQuantity = useCallback((productId, quantity) => {
    if (quantity < 1) {
      setCart((prev) => prev.filter((item) => item.productId !== productId));
    } else {
      setCart((prev) =>
        prev.map((item) =>
          item.productId === productId
            ? { ...item, quantity: Math.min(quantity, 20) }
            : item
        )
      );
    }
  }, []);

  const removeFromCart = useCallback((productId) => {
    setCart((prev) => prev.filter((item) => item.productId !== productId));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const cartCount = useMemo(() => cart.reduce((sum, item) => sum + item.quantity, 0), [cart]);

  const value = useMemo(() => ({
    cart,
    cartCount,
    addToCart,
    updateQuantity,
    removeFromCart,
    clearCart,
  }), [cart, cartCount, addToCart, updateQuantity, removeFromCart, clearCart]);

  return (
    <CartContext.Provider value={value}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
