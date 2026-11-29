import { useState, useEffect, useCallback } from 'react';
import OwnerLayout from '../components/OwnerLayout';
import {
  getOwnerProducts,
  createOwnerProduct,
  updateOwnerProduct,
  archiveOwnerProduct,
  uploadOwnerProductImage,
} from '../api';
import { CATEGORY_LABELS } from '../utils/productCategories';

const TABS = [
  { key: 'all', label: 'All' },
  { key: 'true', label: 'Active' },
  { key: 'false', label: 'Archived' },
];

export default function OwnerProductsPage() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [activeFilter, setActiveFilter] = useState('all');

  // Add/Edit modal
  const [showModal, setShowModal] = useState(false);
  const [editProduct, setEditProduct] = useState(null);
  const [formData, setFormData] = useState({ name: '', category: 'dog_food', description: '', price: '', stock_count: 0 });
  const [formError, setFormError] = useState(null);
  const [formLoading, setFormLoading] = useState(false);

  // Photo upload modal
  const [photoModal, setPhotoModal] = useState(null);
  const [photoFile, setPhotoFile] = useState(null);
  const [photoLoading, setPhotoLoading] = useState(false);

  // Archive confirmation
  const [archiveModal, setArchiveModal] = useState(null);
  const [archiveLoading, setArchiveLoading] = useState(false);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getOwnerProducts({ active: activeFilter });
      setProducts(res.data.products || []);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load products.');
    } finally {
      setLoading(false);
    }
  }, [activeFilter]);

  useEffect(() => { loadProducts(); }, [loadProducts]);

  const openAdd = () => {
    setEditProduct(null);
    setFormData({ name: '', category: 'dog_food', description: '', price: '', stock_count: 0 });
    setFormError(null);
    setShowModal(true);
  };

  const openEdit = (p) => {
    setEditProduct(p);
    setFormData({ name: p.name, category: p.category, description: p.description, price: p.price, stock_count: p.stock_count });
    setFormError(null);
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormLoading(true);
    setFormError(null);
    try {
      const payload = {
        name: formData.name.trim(),
        category: formData.category,
        description: formData.description.trim(),
        price: formData.price.trim(),
        stock_count: Number(formData.stock_count),
      };
      if (editProduct) {
        await updateOwnerProduct(editProduct.id, payload);
        setFeedback({ type: 'success', text: `Product "${payload.name}" updated.` });
      } else {
        await createOwnerProduct(payload);
        setFeedback({ type: 'success', text: `Product "${payload.name}" created.` });
      }
      setShowModal(false);
      loadProducts();
    } catch (err) {
      setFormError(err.response?.data?.error || 'Failed to save product.');
    } finally {
      setFormLoading(false);
    }
  };

  const handleArchive = async () => {
    if (!archiveModal) return;
    setArchiveLoading(true);
    try {
      if (archiveModal.is_active) {
        await archiveOwnerProduct(archiveModal.id);
        setFeedback({ type: 'success', text: `"${archiveModal.name}" archived.` });
      } else {
        await updateOwnerProduct(archiveModal.id, { is_active: true });
        setFeedback({ type: 'success', text: `"${archiveModal.name}" restored.` });
      }
      setArchiveModal(null);
      loadProducts();
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.error || 'Action failed.' });
    } finally {
      setArchiveLoading(false);
    }
  };

  const handlePhotoUpload = async () => {
    if (!photoModal || !photoFile) return;
    setPhotoLoading(true);
    try {
      const fd = new FormData();
      fd.append('image', photoFile);
      await uploadOwnerProductImage(photoModal.id, fd);
      setFeedback({ type: 'success', text: `Photo updated for "${photoModal.name}".` });
      setPhotoModal(null);
      setPhotoFile(null);
      loadProducts();
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.error || 'Upload failed.' });
    } finally {
      setPhotoLoading(false);
    }
  };

  return (
    <OwnerLayout>
      <div className="max-w-6xl w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold font-heading text-main tracking-tight">Products</h1>
            <p className="text-sm text-muted mt-1">Manage the food store catalog.</p>
          </div>
          <button onClick={openAdd} className="self-start sm:self-auto px-4 py-2 rounded-lg bg-admin-accent text-white text-sm font-semibold hover:bg-admin-accent/90 transition-colors shadow-sm">
            + Add Product
          </button>
        </div>

        {/* Feedback */}
        {feedback && (
          <div className={`p-3 rounded-xl border flex items-center justify-between text-sm ${feedback.type === 'success' ? 'bg-success/10 border-success/30 text-success' : 'bg-error/10 border-error/30 text-error'}`}>
            <span>{feedback.text}</span>
            <button onClick={() => setFeedback(null)} className="text-xs font-bold underline ml-4">Dismiss</button>
          </div>
        )}

        {/* Filter Tabs */}
        <div className="border-b border-border flex gap-2 overflow-x-auto pb-px">
          {TABS.map((tab) => (
            <button key={tab.key} onClick={() => setActiveFilter(tab.key)}
              className={`px-4 py-2.5 text-sm font-semibold rounded-t-lg transition-colors border-b-2 whitespace-nowrap ${activeFilter === tab.key ? 'border-admin-accent text-admin-accent bg-white' : 'border-transparent text-muted hover:text-main hover:bg-white/50'}`}>
              {tab.label}
            </button>
          ))}
        </div>

        {/* Loading / Error / Empty */}
        {loading && (
          <div className="bg-white rounded-card border border-border p-12 text-center shadow-soft">
            <div className="inline-block animate-spin text-2xl mb-3" aria-hidden="true">⏳</div>
            <p className="text-sm font-semibold text-main">Loading products…</p>
          </div>
        )}
        {!loading && error && (
          <div className="bg-white rounded-card border border-error/20 p-8 text-center shadow-soft">
            <span className="text-3xl mb-2 block" aria-hidden="true">⚠️</span>
            <p className="text-sm font-bold text-error">{error}</p>
            <button onClick={loadProducts} className="mt-4 px-4 py-2 rounded-lg bg-admin-accent text-white text-xs font-semibold">Retry</button>
          </div>
        )}
        {!loading && !error && products.length === 0 && (
          <div className="bg-white rounded-card border border-border p-12 text-center shadow-soft">
            <span className="text-4xl mb-3 block" aria-hidden="true">📦</span>
            <h3 className="font-heading font-extrabold text-main text-lg">No products yet</h3>
            <p className="text-xs text-muted mt-1">Add your first product to get started.</p>
          </div>
        )}

        {/* Products Grid */}
        {!loading && !error && products.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {products.map((p) => (
              <div key={p.id} className={`bg-white rounded-card border border-border shadow-soft overflow-hidden flex flex-col ${!p.is_active ? 'opacity-60' : ''}`}>
                {/* Image */}
                <div className="relative aspect-[4/3] bg-admin-bg flex items-center justify-center overflow-hidden">
                  {p.image_url ? (
                    <img src={p.image_url} alt={p.name} className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-4xl" aria-hidden="true">📷</span>
                  )}
                  {!p.is_active && (
                    <span className="absolute top-2 right-2 text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-muted/80 text-white">Archived</span>
                  )}
                </div>
                {/* Info */}
                <div className="p-4 flex-1 flex flex-col gap-2">
                  <h3 className="font-heading font-bold text-main text-sm leading-tight truncate">{p.name}</h3>
                  <span className="text-[11px] font-semibold text-admin-accent uppercase">{CATEGORY_LABELS[p.category] || p.category}</span>
                  <div className="flex items-center justify-between mt-auto pt-2">
                    <span className="font-bold text-main">₹{Number(p.price).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                    <span className={`text-xs font-semibold ${p.stock_count > 0 ? 'text-success' : 'text-error'}`}>
                      {p.stock_count > 0 ? `${p.stock_count} in stock` : 'Out of stock'}
                    </span>
                  </div>
                </div>
                {/* Actions */}
                <div className="flex border-t border-border divide-x divide-border">
                  <button onClick={() => openEdit(p)} className="flex-1 py-2 text-xs font-semibold text-admin-accent hover:bg-admin-bg transition-colors">Edit</button>
                  <button onClick={() => setPhotoModal(p)} className="flex-1 py-2 text-xs font-semibold text-muted hover:bg-admin-bg transition-colors">Photo</button>
                  <button onClick={() => setArchiveModal(p)} className="flex-1 py-2 text-xs font-semibold text-error hover:bg-error/5 transition-colors">
                    {p.is_active ? 'Archive' : 'Restore'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ── Add/Edit Modal ── */}
        {showModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm" role="dialog" aria-modal="true">
            <div className="bg-white rounded-card-lg border border-border max-w-lg w-full p-6 shadow-soft space-y-4 max-h-[90vh] overflow-y-auto">
              <h3 className="font-heading font-extrabold text-lg text-main">{editProduct ? 'Edit Product' : 'Add Product'}</h3>
              {formError && <p className="text-sm text-error bg-error/10 p-2 rounded">{formError}</p>}
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-main mb-1">Name *</label>
                  <input type="text" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} required minLength={2} maxLength={150}
                    className="w-full text-sm p-2.5 rounded-lg border border-border focus:outline-none focus:ring-2 focus:ring-admin-accent/30" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-main mb-1">Category *</label>
                  <select value={formData.category} onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="w-full text-sm p-2.5 rounded-lg border border-border focus:outline-none focus:ring-2 focus:ring-admin-accent/30">
                    {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>{v}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-main mb-1">Description *</label>
                  <textarea value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} required minLength={5} maxLength={2000} rows={3}
                    className="w-full text-sm p-2.5 rounded-lg border border-border focus:outline-none focus:ring-2 focus:ring-admin-accent/30" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-main mb-1">Price (₹) *</label>
                    <input type="text" value={formData.price} onChange={(e) => setFormData({ ...formData, price: e.target.value })} required placeholder="499.99" pattern="^\d{1,5}(\.\d{1,2})?$" title="Enter a price like 99.99 (up to 5 digits, 2 decimals)"
                      className="w-full text-sm p-2.5 rounded-lg border border-border focus:outline-none focus:ring-2 focus:ring-admin-accent/30" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-main mb-1">Stock *</label>
                    <input type="number" value={formData.stock_count} onChange={(e) => setFormData({ ...formData, stock_count: e.target.value })} required min={0} max={99999}
                      className="w-full text-sm p-2.5 rounded-lg border border-border focus:outline-none focus:ring-2 focus:ring-admin-accent/30" />
                  </div>
                </div>
                <div className="flex justify-end gap-3 pt-2 border-t border-border">
                  <button type="button" onClick={() => setShowModal(false)} disabled={formLoading} className="px-4 py-2 rounded-lg border border-border text-xs font-semibold text-main hover:bg-admin-bg">Cancel</button>
                  <button type="submit" disabled={formLoading} className="px-4 py-2 rounded-lg bg-admin-accent text-white text-xs font-semibold hover:bg-admin-accent/90 disabled:opacity-50">
                    {formLoading ? 'Saving…' : (editProduct ? 'Update' : 'Create')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ── Photo Upload Modal ── */}
        {photoModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm" role="dialog" aria-modal="true">
            <div className="bg-white rounded-card-lg border border-border max-w-sm w-full p-6 shadow-soft space-y-4">
              <h3 className="font-heading font-extrabold text-lg text-main">Upload Photo</h3>
              <p className="text-xs text-muted">Product: <strong>{photoModal.name}</strong></p>
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setPhotoFile(e.target.files?.[0] || null)}
                className="w-full text-sm border border-border rounded-lg p-2" />
              <div className="flex justify-end gap-3 pt-2 border-t border-border">
                <button onClick={() => { setPhotoModal(null); setPhotoFile(null); }} disabled={photoLoading} className="px-4 py-2 rounded-lg border border-border text-xs font-semibold text-main">Cancel</button>
                <button onClick={handlePhotoUpload} disabled={!photoFile || photoLoading} className="px-4 py-2 rounded-lg bg-admin-accent text-white text-xs font-semibold disabled:opacity-50">
                  {photoLoading ? 'Uploading…' : 'Upload'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ── Archive Confirmation Modal ── */}
        {archiveModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm" role="dialog" aria-modal="true">
            <div className="bg-white rounded-card-lg border border-border max-w-sm w-full p-6 shadow-soft space-y-4">
              <h3 className="font-heading font-extrabold text-lg text-main">{archiveModal.is_active ? 'Archive Product' : 'Restore Product'}</h3>
              <p className="text-xs text-muted">
                {archiveModal.is_active
                  ? `Archiving "${archiveModal.name}" will hide it from the store. You can restore it later.`
                  : `Restoring "${archiveModal.name}" will make it visible in the store again.`}
              </p>
              <div className="flex justify-end gap-3 pt-2 border-t border-border">
                <button onClick={() => setArchiveModal(null)} disabled={archiveLoading} className="px-4 py-2 rounded-lg border border-border text-xs font-semibold text-main">Cancel</button>
                <button onClick={handleArchive} disabled={archiveLoading}
                  className={`px-4 py-2 rounded-lg text-white text-xs font-semibold disabled:opacity-50 ${archiveModal.is_active ? 'bg-error hover:bg-error/90' : 'bg-admin-accent hover:bg-admin-accent/90'}`}>
                  {archiveLoading ? 'Processing…' : (archiveModal.is_active ? 'Archive' : 'Restore')}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </OwnerLayout>
  );
}
