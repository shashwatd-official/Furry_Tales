import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import AdopterLayout from '../components/AdopterLayout';
import { getProducts } from '../api';
import { useCart } from '../context/CartContext';
import { CATEGORY_LABELS, PRODUCT_CATEGORIES } from '../utils/productCategories';
import { priceToPaise, paiseToDisplay } from '../utils/money';

export default function StorePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const { cart, addToCart, updateQuantity, removeFromCart } = useCart();

  const category = searchParams.get('category') || '';
  const q = searchParams.get('q') || '';

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = {};
      if (category) params.category = category;
      if (q) params.q = q;
      const res = await getProducts(params);
      setProducts(res.data.products || []);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load products.');
    } finally {
      setLoading(false);
    }
  }, [category, q]);

  useEffect(() => { loadProducts(); }, [loadProducts]);
  useEffect(() => { document.title = 'Food Store | Furry Tales'; }, []);

  const setCategory = (cat) => {
    const sp = new URLSearchParams(searchParams);
    if (cat) sp.set('category', cat);
    else sp.delete('category');
    setSearchParams(sp, { replace: true });
  };

  const setSearch = (val) => {
    const sp = new URLSearchParams(searchParams);
    if (val.trim()) sp.set('q', val.trim());
    else sp.delete('q');
    setSearchParams(sp, { replace: true });
  };

  const getCartQty = (productId) => {
    const item = cart.find((c) => c.productId === productId);
    return item ? item.quantity : 0;
  };

  return (
    <AdopterLayout>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
        {/* Header */}
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold font-heading text-main tracking-tight">Food & Care Store</h1>
          <p className="text-muted text-sm mt-1">Quality nutrition and essentials for your furry friends.</p>
        </div>

        {/* Search */}
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            placeholder="Search products…"
            defaultValue={q}
            onKeyDown={(e) => { if (e.key === 'Enter') setSearch(e.target.value); }}
            onBlur={(e) => setSearch(e.target.value)}
            className="flex-1 text-sm px-4 py-2.5 rounded-xl border border-border bg-white focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
        </div>

        {/* Category Chips */}
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setCategory('')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors border ${!category ? 'bg-primary text-white border-primary' : 'bg-white text-muted border-border hover:border-primary hover:text-primary'}`}
          >
            All
          </button>
          {PRODUCT_CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategory(cat)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors border ${category === cat ? 'bg-primary text-white border-primary' : 'bg-white text-muted border-border hover:border-primary hover:text-primary'}`}
            >
              {CATEGORY_LABELS[cat]}
            </button>
          ))}
        </div>

        {/* Loading / Error / Empty */}
        {loading && (
          <div className="text-center py-16">
            <div className="inline-block animate-spin text-2xl mb-3" aria-hidden="true">⏳</div>
            <p className="text-sm font-semibold text-main">Loading products…</p>
          </div>
        )}
        {!loading && error && (
          <div className="text-center py-16">
            <span className="text-3xl mb-2 block" aria-hidden="true">⚠️</span>
            <p className="text-sm font-bold text-error">{error}</p>
            <button onClick={loadProducts} className="mt-4 px-4 py-2 rounded-lg bg-primary text-white text-xs font-semibold">Retry</button>
          </div>
        )}
        {!loading && !error && products.length === 0 && (
          <div className="text-center py-16">
            <span className="text-4xl mb-3 block" aria-hidden="true">🔍</span>
            <h3 className="font-heading font-extrabold text-main text-lg">No products found</h3>
            <p className="text-xs text-muted mt-1">Try a different search or category.</p>
          </div>
        )}

        {/* Product Grid */}
        {!loading && !error && products.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {products.map((p) => {
              const qty = getCartQty(p.id);
              const outOfStock = p.stock_count <= 0;
              return (
                <div key={p.id} className="bg-white rounded-card border border-border shadow-soft hover:shadow-soft-hover transition-shadow overflow-hidden flex flex-col">
                  {/* Image */}
                  <div className="relative aspect-[4/3] bg-background flex items-center justify-center overflow-hidden">
                    {p.image_url ? (
                      <img src={p.image_url} alt={p.name} loading="lazy" className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-4xl" aria-hidden="true">📦</span>
                    )}
                    {outOfStock && (
                      <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                        <span className="text-white font-bold text-sm bg-error/90 px-3 py-1 rounded">Out of stock</span>
                      </div>
                    )}
                  </div>

                  {/* Info */}
                  <div className="p-4 flex-1 flex flex-col gap-1.5">
                    <span className="text-[10px] font-bold uppercase text-primary tracking-wider">{CATEGORY_LABELS[p.category] || p.category}</span>
                    <h3 className="font-heading font-bold text-main text-sm leading-tight">{p.name}</h3>
                    <p className="text-xs text-muted line-clamp-2">{p.description}</p>
                    <div className="flex items-center justify-between mt-auto pt-2">
                      {(() => {
                        let priceDisplay;
                        let priceUnavailable = false;
                        try {
                          const paise = priceToPaise(p.price);
                          priceDisplay = paiseToDisplay(paise);
                        } catch {
                          priceUnavailable = true;
                          priceDisplay = 'Price unavailable';
                        }
                        return (
                          <span className={`font-bold ${priceUnavailable ? 'text-xs text-error font-semibold' : 'text-main text-lg'}`}>
                            {priceDisplay}
                          </span>
                        );
                      })()}
                      {!outOfStock && p.stock_count <= 5 && (
                        <span className="text-[10px] font-semibold text-warning">Only {p.stock_count} left</span>
                      )}
                    </div>
                  </div>

                  {/* Cart Actions */}
                  <div className="px-4 pb-4">
                    {outOfStock ? (
                      <button disabled className="w-full py-2.5 rounded-xl bg-background text-muted text-sm font-semibold cursor-not-allowed">
                        Out of stock
                      </button>
                    ) : qty === 0 ? (
                      <button
                        onClick={() => addToCart(p.id)}
                        className="w-full py-2.5 rounded-xl bg-primary text-white text-sm font-semibold hover:bg-primary-hover transition-colors min-h-[44px]"
                      >
                        Add to cart
                      </button>
                    ) : (
                      <div className="flex items-center justify-center gap-3">
                        <button
                          onClick={() => qty <= 1 ? removeFromCart(p.id) : updateQuantity(p.id, qty - 1)}
                          className="w-10 h-10 rounded-lg border border-border text-main font-bold hover:bg-background transition-colors min-h-[44px]"
                          aria-label="Decrease quantity"
                        >
                          −
                        </button>
                        <span className="w-8 text-center font-bold text-main">{qty}</span>
                        <button
                          onClick={() => updateQuantity(p.id, qty + 1)}
                          disabled={qty >= 20 || qty >= p.stock_count}
                          className="w-10 h-10 rounded-lg border border-border text-main font-bold hover:bg-background transition-colors disabled:opacity-30 min-h-[44px]"
                          aria-label="Increase quantity"
                        >
                          +
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AdopterLayout>
  );
}
