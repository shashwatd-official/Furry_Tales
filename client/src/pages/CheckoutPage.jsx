import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import AdopterLayout from '../components/AdopterLayout';
import { useCart } from '../context/CartContext';
import { getProducts, placeOrder } from '../api';
import { priceToPaise, paiseToDisplay } from '../utils/money';

export default function CheckoutPage() {
  const { cart, clearCart } = useCart();
  const [products, setProducts] = useState({});
  const [loading, setLoading] = useState(true);
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null); // { order }

  const hydrate = useCallback(async () => {
    if (cart.length === 0) { setLoading(false); return; }
    setLoading(true);
    try {
      const res = await getProducts({});
      const map = {};
      for (const p of res.data.products || []) { map[p.id] = p; }
      setProducts(map);
    } catch { /* best effort */ }
    finally { setLoading(false); }
  }, [cart.length]);

  useEffect(() => { hydrate(); }, [hydrate]);
  useEffect(() => { document.title = 'Checkout | Furry Tales'; }, []);

  const available = cart.filter((c) => {
    const p = products[c.productId];
    if (!p || p.stock_count <= 0) return false;
    try {
      priceToPaise(p.price);
      return true;
    } catch {
      return false;
    }
  });
  const totalPaise = available.reduce((sum, c) => {
    try {
      return sum + priceToPaise(products[c.productId].price) * c.quantity;
    } catch {
      return sum;
    }
  }, 0);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await placeOrder({
        items: available.map((c) => ({ product_id: c.productId, quantity: c.quantity })),
        delivery_address: deliveryAddress.trim(),
        phone: phone.trim(),
      });
      setSuccess(res.data.order);
      clearCart();
    } catch (err) {
      if (err.response?.status === 409) {
        setError(err.response.data.error);
        hydrate(); // refresh product data
      } else {
        setError(err.response?.data?.error || 'Something went wrong. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  // Success screen
  if (success) {
    return (
      <AdopterLayout>
        <div className="max-w-2xl mx-auto px-4 sm:px-6 py-16 text-center space-y-6">
          <span className="text-5xl block" aria-hidden="true">🎉</span>
          <h1 className="text-2xl font-extrabold font-heading text-main">Order Placed!</h1>
          <p className="text-muted text-sm">Order <strong>#{success.order_number}</strong> has been placed successfully.</p>
          <div className="bg-white rounded-card border border-border p-5 text-left space-y-3 shadow-soft max-w-md mx-auto">
            <div className="flex justify-between text-sm">
              <span className="text-muted">Total</span>
              <span className="font-bold text-main">₹{Number(success.total).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
            </div>
            <div className="text-xs text-muted space-y-1">
              <p>📍 {success.delivery_address}</p>
              <p>📞 {success.phone}</p>
            </div>
            <div className="text-xs text-warning bg-warning/10 border border-warning/30 p-2 rounded">
              💰 Pay on delivery or pickup. There is no online payment.
            </div>
          </div>
          <div className="flex justify-center gap-4">
            <Link to="/my-orders" className="px-5 py-2.5 rounded-xl bg-primary text-white font-bold text-sm hover:bg-primary-hover transition-colors">View My Orders</Link>
            <Link to="/store" className="px-5 py-2.5 rounded-xl border border-border text-main font-bold text-sm hover:bg-background transition-colors">Continue Shopping</Link>
          </div>
        </div>
      </AdopterLayout>
    );
  }

  // Empty cart
  if (cart.length === 0 && !loading) {
    return (
      <AdopterLayout>
        <div className="max-w-2xl mx-auto px-4 sm:px-6 py-16 text-center">
          <span className="text-5xl mb-4 block" aria-hidden="true">🛒</span>
          <h1 className="text-2xl font-extrabold font-heading text-main mb-2">Nothing to checkout</h1>
          <p className="text-muted text-sm mb-6">Your cart is empty.</p>
          <Link to="/store" className="inline-flex px-6 py-3 rounded-xl bg-primary text-white font-bold text-sm hover:bg-primary-hover">Go to Store</Link>
        </div>
      </AdopterLayout>
    );
  }

  return (
    <AdopterLayout>
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-8">
        <h1 className="text-2xl sm:text-3xl font-extrabold font-heading text-main tracking-tight">Checkout</h1>

        {loading ? (
          <div className="text-center py-12">
            <div className="inline-block animate-spin text-2xl mb-3" aria-hidden="true">⏳</div>
            <p className="text-sm text-muted">Loading…</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-5 gap-8">
            {/* Order Summary */}
            <div className="md:col-span-3 space-y-4">
              <h2 className="font-heading font-bold text-main text-lg">Order Summary</h2>
              <div className="space-y-2">
                {available.map((c) => {
                  const p = products[c.productId];
                  let linePaise = 0;
                  let priceUnavailable = false;
                  try {
                    linePaise = priceToPaise(p.price) * c.quantity;
                  } catch {
                    priceUnavailable = true;
                  }
                  return (
                    <div key={c.productId} className="bg-white rounded-lg border border-border p-3 flex items-center gap-3">
                      {p.image_url ? (
                        <img src={p.image_url} alt="" className="w-12 h-12 rounded object-cover bg-background flex-shrink-0" />
                      ) : (
                        <div className="w-12 h-12 rounded bg-background flex items-center justify-center flex-shrink-0"><span aria-hidden="true">📦</span></div>
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-main truncate">{p.name}</p>
                        {priceUnavailable ? (
                          <p className="text-xs text-error font-semibold">Price unavailable</p>
                        ) : (
                          <p className="text-xs text-muted">₹{Number(p.price).toLocaleString('en-IN', { minimumFractionDigits: 2 })} × {c.quantity}</p>
                        )}
                      </div>
                      <span className="font-bold text-main text-sm">
                        {priceUnavailable ? (
                          <span className="text-xs text-error font-semibold">Price unavailable</span>
                        ) : (
                          paiseToDisplay(linePaise)
                        )}
                      </span>
                    </div>
                  );
                })}
              </div>
              <div className="flex justify-between items-center pt-2 border-t border-border">
                <span className="font-bold text-main">Total</span>
                <span className="font-extrabold text-main text-xl">{paiseToDisplay(totalPaise)}</span>
              </div>
            </div>

            {/* Delivery Form */}
            <div className="md:col-span-2">
              <div className="bg-white rounded-card border border-border p-5 shadow-soft space-y-4 sticky top-24">
                <h2 className="font-heading font-bold text-main text-lg">Delivery Details</h2>
                {error && <p className="text-sm text-error bg-error/10 p-2 rounded">{error}</p>}
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-main mb-1">Delivery Address *</label>
                    <textarea value={deliveryAddress} onChange={(e) => setDeliveryAddress(e.target.value)} required minLength={10} maxLength={300} rows={3} placeholder="Full address including city and pincode"
                      className="w-full text-sm p-2.5 rounded-lg border border-border focus:outline-none focus:ring-2 focus:ring-primary/30" />
                    <span className="text-[10px] text-muted">{deliveryAddress.length}/300</span>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-main mb-1">Phone Number *</label>
                    <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required minLength={7} placeholder="+91 98765 43210"
                      className="w-full text-sm p-2.5 rounded-lg border border-border focus:outline-none focus:ring-2 focus:ring-primary/30" />
                  </div>
                  <div className="p-3 rounded-lg bg-warning/10 border border-warning/30 text-xs text-warning">
                    💰 Pay on delivery or pickup. There is no online payment.
                  </div>
                  <button type="submit" disabled={submitting || available.length === 0}
                    className="w-full py-3 rounded-xl bg-primary text-white font-bold text-sm hover:bg-primary-hover transition-colors disabled:opacity-50 min-h-[44px]">
                    {submitting ? 'Placing Order…' : `Place Order — ${paiseToDisplay(totalPaise)}`}
                  </button>
                </form>
              </div>
            </div>
          </div>
        )}
      </div>
    </AdopterLayout>
  );
}
