import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import AdopterLayout from '../components/AdopterLayout';
import { useCart } from '../context/CartContext';
import { getProducts } from '../api';
import { priceToPaise, paiseToDisplay } from '../utils/money';

export default function CartPage() {
  const { cart, updateQuantity, removeFromCart, clearCart } = useCart();
  const [products, setProducts] = useState({});
  const [loading, setLoading] = useState(true);

  // Hydrate product details from server
  const hydrate = useCallback(async () => {
    if (cart.length === 0) { setLoading(false); return; }
    setLoading(true);
    try {
      const res = await getProducts({});
      const map = {};
      for (const p of res.data.products || []) { map[p.id] = p; }
      setProducts(map);
    } catch {
      // best effort
    } finally {
      setLoading(false);
    }
  }, [cart.length]);

  useEffect(() => { hydrate(); }, [hydrate]);
  useEffect(() => { document.title = 'Cart | Furry Tales'; }, []);

  const cartItems = cart.map((c) => ({
    ...c,
    product: products[c.productId],
  }));

  const unavailable = cartItems.filter((c) => !c.product || c.product.stock_count <= 0);
  const available = cartItems.filter((c) => c.product && c.product.stock_count > 0);

  const totalPaise = available.reduce((sum, c) => {
    try {
      return sum + priceToPaise(c.product.price) * c.quantity;
    } catch {
      return sum;
    }
  }, 0);

  if (cart.length === 0 && !loading) {
    return (
      <AdopterLayout>
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-16 text-center">
          <span className="text-5xl mb-4 block" aria-hidden="true">🛒</span>
          <h1 className="text-2xl font-extrabold font-heading text-main mb-2">Your cart is empty</h1>
          <p className="text-muted text-sm mb-6">Browse the store and add some products!</p>
          <Link to="/store" className="inline-flex items-center px-6 py-3 rounded-xl bg-primary text-white font-bold text-sm hover:bg-primary-hover transition-colors">
            Go to Store
          </Link>
        </div>
      </AdopterLayout>
    );
  }

  return (
    <AdopterLayout>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl sm:text-3xl font-extrabold font-heading text-main tracking-tight">Your Cart</h1>
          <button onClick={clearCart} className="text-xs font-semibold text-error hover:underline">Clear cart</button>
        </div>

        {loading ? (
          <div className="text-center py-12">
            <div className="inline-block animate-spin text-2xl mb-3" aria-hidden="true">⏳</div>
            <p className="text-sm text-muted">Loading cart…</p>
          </div>
        ) : (
          <>
            {/* Unavailable notice */}
            {unavailable.length > 0 && (
              <div className="p-3 rounded-xl bg-warning/10 border border-warning/30 text-warning text-xs">
                <strong>{unavailable.length} item{unavailable.length > 1 ? 's' : ''}</strong> in your cart {unavailable.length > 1 ? 'are' : 'is'} unavailable or out of stock and will not be included in your order.
              </div>
            )}

            {/* Cart Items */}
            <div className="space-y-3">
              {cartItems.map((c) => {
                const p = c.product;
                if (!p) {
                  return (
                    <div key={c.productId} className="bg-white rounded-card border border-border p-4 flex items-center justify-between opacity-60">
                      <span className="text-xs text-muted">Product unavailable</span>
                      <button onClick={() => removeFromCart(c.productId)} className="text-xs font-semibold text-error hover:underline">Remove</button>
                    </div>
                  );
                }
                const outOfStock = p.stock_count <= 0;
                let linePaise = 0;
                let priceUnavailable = false;
                try {
                  linePaise = priceToPaise(p.price) * c.quantity;
                } catch {
                  priceUnavailable = true;
                }
                return (
                  <div key={c.productId} className={`bg-white rounded-card border border-border p-4 flex gap-4 items-center ${outOfStock ? 'opacity-50' : ''}`}>
                    {p.image_url ? (
                      <img src={p.image_url} alt="" className="w-16 h-16 rounded-lg object-cover bg-background flex-shrink-0" />
                    ) : (
                      <div className="w-16 h-16 rounded-lg bg-background flex items-center justify-center flex-shrink-0"><span className="text-2xl" aria-hidden="true">📦</span></div>
                    )}
                    <div className="flex-1 min-w-0">
                      <h3 className="font-heading font-bold text-main text-sm truncate">{p.name}</h3>
                      {priceUnavailable ? (
                        <p className="text-xs text-error font-semibold">Price unavailable</p>
                      ) : (
                        <p className="text-xs text-muted">₹{Number(p.price).toLocaleString('en-IN', { minimumFractionDigits: 2 })} each</p>
                      )}
                      {outOfStock && <p className="text-xs text-error font-semibold mt-1">Out of stock</p>}
                    </div>
                    {!outOfStock && (
                      <div className="flex items-center gap-2">
                        <button onClick={() => c.quantity <= 1 ? removeFromCart(c.productId) : updateQuantity(c.productId, c.quantity - 1)}
                          className="w-8 h-8 rounded-lg border border-border text-main font-bold text-sm hover:bg-background min-h-[44px] min-w-[44px] flex items-center justify-center" aria-label="Decrease">−</button>
                        <span className="w-6 text-center font-bold text-sm">{c.quantity}</span>
                        <button onClick={() => updateQuantity(c.productId, c.quantity + 1)} disabled={c.quantity >= 20 || c.quantity >= p.stock_count}
                          className="w-8 h-8 rounded-lg border border-border text-main font-bold text-sm hover:bg-background disabled:opacity-30 min-h-[44px] min-w-[44px] flex items-center justify-center" aria-label="Increase">+</button>
                      </div>
                    )}
                    <div className="text-right flex-shrink-0">
                      <span className="font-bold text-main text-sm">
                        {priceUnavailable ? (
                          <span className="text-error text-xs font-semibold">Price unavailable</span>
                        ) : (
                          paiseToDisplay(linePaise)
                        )}
                      </span>
                      <button onClick={() => removeFromCart(c.productId)} className="block text-[10px] font-semibold text-error hover:underline mt-1">Remove</button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Summary */}
            {available.length > 0 && (
              <div className="bg-white rounded-card border border-border p-5 shadow-soft space-y-4">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted">{available.length} item{available.length > 1 ? 's' : ''}</span>
                  <span className="font-extrabold text-main text-xl">{paiseToDisplay(totalPaise)}</span>
                </div>
                <Link to="/checkout"
                  className="block w-full text-center py-3 rounded-xl bg-primary text-white font-bold text-sm hover:bg-primary-hover transition-colors min-h-[44px]">
                  Proceed to Checkout
                </Link>
                <p className="text-[11px] text-muted text-center">Pay on delivery or pickup. No online payment.</p>
              </div>
            )}

            <div className="text-center">
              <Link to="/store" className="text-sm font-semibold text-primary hover:underline">← Continue Shopping</Link>
            </div>
          </>
        )}
      </div>
    </AdopterLayout>
  );
}
