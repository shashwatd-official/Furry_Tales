import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate, NavLink } from 'react-router-dom';

/**
 * OwnerLayout — Shared sidebar layout for owner pages (centers, products, orders).
 * Grey #F4F5F6 background, forest-green #355C4A accents, compact professional.
 */
export default function OwnerLayout({ children, activeSection = 'centers' }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const navItems = [
    { key: 'centers', to: '/owner', label: 'Centers', icon: '🏢' },
    { key: 'products', to: '/owner/products', label: 'Products', icon: '📦' },
    { key: 'orders', to: '/owner/orders', label: 'Orders', icon: '🛒' },
  ];

  return (
    <div className="min-h-screen bg-admin-bg text-main flex flex-col md:flex-row font-sans">
      {/* Mobile Header */}
      <header className="md:hidden bg-white border-b border-border px-4 py-3 flex items-center justify-between sticky top-0 z-20">
        <div className="flex items-center gap-2">
          <span className="text-xl" aria-hidden="true">🐾</span>
          <span className="font-heading font-extrabold text-admin-accent tracking-tight text-lg">
            Furry Tales
          </span>
          <span className="text-xs bg-admin-bg text-muted px-2 py-0.5 rounded font-mono">
            Owner
          </span>
        </div>
        <button
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="p-2 rounded-md hover:bg-admin-bg border border-border text-main focus:outline-none"
          aria-label="Toggle navigation menu"
        >
          {sidebarOpen ? '✕' : '☰'}
        </button>
      </header>

      {/* Sidebar */}
      <aside
        className={`
          fixed md:static inset-y-0 left-0 z-30
          w-64 bg-white border-r border-border flex flex-col justify-between
          transform transition-transform duration-200 ease-in-out
          ${sidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
        `}
      >
        <div>
          {/* Logo */}
          <div className="p-6 border-b border-border hidden md:flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-2xl" aria-hidden="true">🐾</span>
              <div>
                <h2 className="font-heading font-extrabold text-admin-accent text-lg leading-tight">
                  Furry Tales
                </h2>
                <span className="text-[11px] text-muted font-mono uppercase tracking-wider">
                  Platform Owner
                </span>
              </div>
            </div>
          </div>

          {/* Navigation */}
          <nav className="p-4 space-y-1">
            <div className="px-3 py-2 text-xs font-semibold text-muted uppercase tracking-wider">
              Management
            </div>
            {navItems.map((item) => (
              <NavLink
                key={item.key}
                to={item.to}
                end={item.key === 'centers'}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-semibold transition-colors ${
                    isActive
                      ? 'bg-admin-bg text-admin-accent border border-admin-accent/20'
                      : 'text-muted hover:text-main hover:bg-admin-bg/60 border border-transparent'
                  }`
                }
              >
                <span aria-hidden="true">{item.icon}</span>
                <span>{item.label}</span>
              </NavLink>
            ))}
          </nav>
        </div>

        {/* User Info & Logout */}
        <div className="p-4 border-t border-border bg-admin-bg/40">
          <div className="mb-3 px-1">
            <p className="text-xs text-muted">Signed in as</p>
            <p className="text-sm font-bold truncate text-main">{user?.name || user?.email}</p>
            <p className="text-[11px] text-muted truncate">{user?.email}</p>
          </div>
          <button
            onClick={handleLogout}
            className="w-full py-2 px-3 rounded-lg border border-border bg-white text-xs font-semibold text-main hover:bg-admin-bg hover:text-error transition-colors flex items-center justify-center gap-2"
          >
            <span>Log out</span>
          </button>
        </div>
      </aside>

      {/* Overlay for mobile sidebar */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 bg-black/20 z-20 md:hidden"
        />
      )}

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 overflow-y-auto">
        {children}
      </main>
    </div>
  );
}
