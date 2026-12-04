import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import AdopterLayout from '../components/AdopterLayout';
import { getMyOrders } from '../api';
import { priceToPaise } from '../utils/money';

const STATUS_STYLES = {
  placed: 'bg-warning/10 text-warning border-warning/30',
  confirmed: 'bg-blue-50 text-blue-700 border-blue-200',
  completed: 'bg-success/10 text-success border-success/30',
  cancelled: 'bg-muted/10 text-muted border-border',
};

const STATUS_ICONS = {
  placed: '🕐',
  confirmed: '✓',
  completed: '✅',
  cancelled: '✕',
};

export default function MyOrdersPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    document.title = 'My Orders | Furry Tales';
    (async () => {
      try {
        const res = await getMyOrders();
        setOrders(res.data.orders || []);
      } catch (err) {
        setError(err.response?.data?.error || 'Failed to load orders.');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const formatDate = (iso) => {
    try { return new Date(iso).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }); }
    catch { return iso; }
  };

  return (
    <AdopterLayout>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold font-heading text-main tracking-tight">My Orders</h1>
          <p className="text-muted text-sm mt-1">Track your food store orders.</p>
        </div>

        {loading && (
          <div className="text-center py-16">
            <div className="inline-block animate-spin text-2xl mb-3" aria-hidden="true">⏳</div>
            <p className="text-sm font-semibold text-main">Loading orders…</p>
          </div>
        )}

        {!loading && error && (
          <div className="text-center py-16">
            <span className="text-3xl mb-2 block" aria-hidden="true">⚠️</span>
            <p className="text-sm font-bold text-error">{error}</p>
          </div>
        )}

        {!loading && !error && orders.length === 0 && (
          <div className="text-center py-16">
            <span className="text-5xl mb-4 block" aria-hidden="true">📦</span>
            <h2 className="text-xl font-extrabold font-heading text-main mb-2">No orders yet</h2>
            <p className="text-muted text-sm mb-6">When you place an order from the store, it will appear here.</p>
            <Link to="/store" className="inline-flex px-6 py-3 rounded-xl bg-primary text-white font-bold text-sm hover:bg-primary-hover transition-colors">
              Go to Store
            </Link>
          </div>
        )}

        {!loading && !error && orders.length > 0 && (
          <div className="space-y-4">
            {orders.map((order) => (
              <div key={order.id} className="bg-white rounded-card border border-border shadow-soft overflow-hidden">
                {/* Header */}
                <div className="p-4 sm:p-5 border-b border-border/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-heading font-bold text-main text-sm">Order #{order.order_number}</span>
                      <span className={`text-[11px] uppercase tracking-wider font-bold px-2.5 py-0.5 rounded-full border inline-flex items-center gap-1 ${STATUS_STYLES[order.status] || ''}`}>
                        <span aria-hidden="true">{STATUS_ICONS[order.status]}</span> {order.status}
                      </span>
                    </div>
                    <p className="text-xs text-muted mt-1">{formatDate(order.created_at)}</p>
                  </div>
                  <span className="font-bold text-main text-lg">₹{Number(order.total).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                </div>

                {/* Items */}
                <div className="p-4 sm:p-5 space-y-2">
                  {order.items.map((item, i) => {
                    let itemPriceDisplay = `₹${item.price_at_purchase} × ${item.quantity}`;
                    let itemLineTotal = `₹${item.line_total}`;
                    try {
                      priceToPaise(item.price_at_purchase);
                    } catch {
                      itemPriceDisplay = 'Price unavailable';
                    }
                    try {
                      priceToPaise(item.line_total);
                    } catch {
                      itemLineTotal = 'Price unavailable';
                    }
                    return (
                      <div key={i} className="flex items-center gap-3 text-xs">
                        {item.product_image_url ? (
                          <img src={item.product_image_url} alt="" className="w-10 h-10 rounded object-cover bg-background flex-shrink-0" />
                        ) : (
                          <div className="w-10 h-10 rounded bg-background flex items-center justify-center flex-shrink-0"><span aria-hidden="true">📦</span></div>
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-main truncate">{item.product_name}</p>
                          <p className={`text-muted ${itemPriceDisplay === 'Price unavailable' ? 'text-error font-semibold' : ''}`}>
                            {itemPriceDisplay}
                          </p>
                        </div>
                        <span className={`font-bold ${itemLineTotal === 'Price unavailable' ? 'text-error text-xs' : 'text-main'}`}>
                          {itemLineTotal}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Delivery Info */}
                <div className="px-4 sm:px-5 pb-4 text-xs text-muted">
                  <p>📍 {order.delivery_address}</p>
                  <p>📞 {order.phone}</p>
                  {order.status === 'placed' && (
                    <p className="mt-2 text-warning">💰 Pay on delivery or pickup. There is no online payment.</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AdopterLayout>
  );
}
