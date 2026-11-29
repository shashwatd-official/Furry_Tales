import { useState, useEffect, useCallback } from 'react';
import OwnerLayout from '../components/OwnerLayout';
import { getOwnerOrders, updateOwnerOrderStatus } from '../api';
import { CATEGORY_LABELS } from '../utils/productCategories';

const STATUS_TABS = [
  { key: 'all', label: 'All' },
  { key: 'placed', label: 'Placed' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'completed', label: 'Completed' },
  { key: 'cancelled', label: 'Cancelled' },
];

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

export default function OwnerOrdersPage() {
  const [orders, setOrders] = useState([]);
  const [counts, setCounts] = useState({ placed: 0, confirmed: 0, completed: 0, cancelled: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [activeTab, setActiveTab] = useState('all');

  const [actionModal, setActionModal] = useState(null); // { order, newStatus }
  const [actionLoading, setActionLoading] = useState(false);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getOwnerOrders(activeTab === 'all' ? undefined : activeTab);
      setOrders(res.data.orders || []);
      setCounts(res.data.counts || {});
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load orders.');
    } finally {
      setLoading(false);
    }
  }, [activeTab]);

  useEffect(() => { loadOrders(); }, [loadOrders]);

  const handleStatusAction = async () => {
    if (!actionModal) return;
    setActionLoading(true);
    try {
      await updateOwnerOrderStatus(actionModal.order.id, actionModal.newStatus);
      setFeedback({ type: 'success', text: `Order #${actionModal.order.order_number} → ${actionModal.newStatus}.` });
      setActionModal(null);
      loadOrders();
    } catch (err) {
      if (err.response?.status === 409) {
        setFeedback({ type: 'warning', text: err.response.data.error });
        setActionModal(null);
        loadOrders();
      } else {
        setFeedback({ type: 'error', text: err.response?.data?.error || 'Action failed.' });
      }
    } finally {
      setActionLoading(false);
    }
  };

  const formatDate = (iso) => {
    try { return new Date(iso).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }); }
    catch { return iso; }
  };

  const totalCount = counts.placed + counts.confirmed + counts.completed + counts.cancelled;

  return (
    <OwnerLayout>
      <div className="max-w-6xl w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold font-heading text-main tracking-tight">Orders</h1>
            <p className="text-sm text-muted mt-1">Manage customer orders.</p>
          </div>
          <button onClick={loadOrders} disabled={loading} className="self-start sm:self-auto px-3.5 py-2 rounded-lg border border-border bg-white text-xs font-semibold text-main hover:bg-admin-bg">
            {loading ? 'Refreshing…' : '↻ Refresh'}
          </button>
        </div>

        {/* Feedback */}
        {feedback && (
          <div className={`p-3 rounded-xl border flex items-center justify-between text-sm ${feedback.type === 'success' ? 'bg-success/10 border-success/30 text-success' : feedback.type === 'warning' ? 'bg-warning/10 border-warning/30 text-warning' : 'bg-error/10 border-error/30 text-error'}`}>
            <span>{feedback.text}</span>
            <button onClick={() => setFeedback(null)} className="text-xs font-bold underline ml-4">Dismiss</button>
          </div>
        )}

        {/* Status Tabs */}
        <div className="border-b border-border flex gap-2 overflow-x-auto pb-px">
          {STATUS_TABS.map((tab) => {
            const count = tab.key === 'all' ? totalCount : (counts[tab.key] || 0);
            return (
              <button key={tab.key} onClick={() => setActiveTab(tab.key)}
                className={`flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-t-lg transition-colors border-b-2 whitespace-nowrap ${activeTab === tab.key ? 'border-admin-accent text-admin-accent bg-white' : 'border-transparent text-muted hover:text-main hover:bg-white/50'}`}>
                <span>{tab.label}</span>
                <span className={`text-xs px-2 py-0.5 rounded-full font-bold ${activeTab === tab.key ? 'bg-admin-accent text-white' : 'bg-border/60 text-muted'}`}>{count}</span>
              </button>
            );
          })}
        </div>

        {/* Loading / Error / Empty */}
        {loading && (
          <div className="bg-white rounded-card border border-border p-12 text-center shadow-soft">
            <div className="inline-block animate-spin text-2xl mb-3" aria-hidden="true">⏳</div>
            <p className="text-sm font-semibold text-main">Loading orders…</p>
          </div>
        )}
        {!loading && error && (
          <div className="bg-white rounded-card border border-error/20 p-8 text-center shadow-soft">
            <p className="text-sm font-bold text-error">{error}</p>
            <button onClick={loadOrders} className="mt-4 px-4 py-2 rounded-lg bg-admin-accent text-white text-xs font-semibold">Retry</button>
          </div>
        )}
        {!loading && !error && orders.length === 0 && (
          <div className="bg-white rounded-card border border-border p-12 text-center shadow-soft">
            <span className="text-4xl mb-3 block" aria-hidden="true">🛒</span>
            <h3 className="font-heading font-extrabold text-main text-lg">No orders</h3>
            <p className="text-xs text-muted mt-1">{activeTab === 'all' ? 'No orders have been placed yet.' : `No ${activeTab} orders.`}</p>
          </div>
        )}

        {/* Orders List */}
        {!loading && !error && orders.length > 0 && (
          <div className="space-y-4">
            {orders.map((order) => (
              <div key={order.id} className="bg-white rounded-card border border-border shadow-soft overflow-hidden">
                {/* Order Header */}
                <div className="p-4 sm:p-5 border-b border-border/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-heading font-bold text-main text-sm">#{order.order_number}</span>
                      <span className={`text-[11px] uppercase tracking-wider font-bold px-2.5 py-0.5 rounded-full border inline-flex items-center gap-1 ${STATUS_STYLES[order.status] || ''}`}>
                        <span aria-hidden="true">{STATUS_ICONS[order.status]}</span> {order.status}
                      </span>
                    </div>
                    <p className="text-xs text-muted mt-1">{formatDate(order.created_at)} · {order.customer_name}</p>
                    <p className="text-xs text-muted">📍 {order.delivery_address} · 📞 {order.phone}</p>
                  </div>
                  <span className="font-bold text-main text-lg">₹{Number(order.total).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                </div>

                {/* Items */}
                <div className="p-4 sm:p-5 space-y-2">
                  {order.items.map((item, i) => (
                    <div key={i} className="flex items-center gap-3 text-xs">
                      {item.product_image_url ? (
                        <img src={item.product_image_url} alt="" className="w-10 h-10 rounded object-cover bg-admin-bg flex-shrink-0" />
                      ) : (
                        <div className="w-10 h-10 rounded bg-admin-bg flex items-center justify-center flex-shrink-0"><span aria-hidden="true">📦</span></div>
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-main truncate">{item.product_name}</p>
                        <p className="text-muted">₹{item.price_at_purchase} × {item.quantity}</p>
                      </div>
                      <span className="font-bold text-main whitespace-nowrap">₹{item.line_total}</span>
                    </div>
                  ))}
                </div>

                {/* Actions */}
                <div className="flex justify-end gap-2 p-4 pt-2 border-t border-border/40">
                  {order.status === 'placed' && (
                    <>
                      <button onClick={() => setActionModal({ order, newStatus: 'confirmed' })} className="px-3 py-1.5 rounded-lg bg-admin-accent text-white text-xs font-semibold hover:bg-admin-accent/90">Confirm</button>
                      <button onClick={() => setActionModal({ order, newStatus: 'cancelled' })} className="px-3 py-1.5 rounded-lg border border-error/30 text-error text-xs font-semibold hover:bg-error hover:text-white">Cancel</button>
                    </>
                  )}
                  {order.status === 'confirmed' && (
                    <>
                      <button onClick={() => setActionModal({ order, newStatus: 'completed' })} className="px-3 py-1.5 rounded-lg bg-success text-white text-xs font-semibold hover:bg-success/90">Complete</button>
                      <button onClick={() => setActionModal({ order, newStatus: 'cancelled' })} className="px-3 py-1.5 rounded-lg border border-error/30 text-error text-xs font-semibold hover:bg-error hover:text-white">Cancel</button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Action Confirmation Modal */}
        {actionModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm" role="dialog" aria-modal="true">
            <div className="bg-white rounded-card-lg border border-border max-w-sm w-full p-6 shadow-soft space-y-4">
              <h3 className="font-heading font-extrabold text-lg text-main">
                {actionModal.newStatus === 'cancelled' ? 'Cancel Order' : actionModal.newStatus === 'confirmed' ? 'Confirm Order' : 'Complete Order'}
              </h3>
              <p className="text-xs text-muted">
                {actionModal.newStatus === 'cancelled'
                  ? `Cancelling order #${actionModal.order.order_number} will restore the product stock. This cannot be undone.`
                  : `Mark order #${actionModal.order.order_number} as ${actionModal.newStatus}?`}
              </p>
              <div className="flex justify-end gap-3 pt-2 border-t border-border">
                <button onClick={() => setActionModal(null)} disabled={actionLoading} className="px-4 py-2 rounded-lg border border-border text-xs font-semibold text-main">Cancel</button>
                <button onClick={handleStatusAction} disabled={actionLoading}
                  className={`px-4 py-2 rounded-lg text-white text-xs font-semibold disabled:opacity-50 ${actionModal.newStatus === 'cancelled' ? 'bg-error hover:bg-error/90' : 'bg-admin-accent hover:bg-admin-accent/90'}`}>
                  {actionLoading ? 'Processing…' : 'Confirm'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </OwnerLayout>
  );
}
