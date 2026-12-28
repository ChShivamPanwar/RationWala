import {
  ChevronRight,
  Download,
  LogOut,
  MapPin,
  Menu,
  Moon,
  Package,
  Settings,
  ShoppingBag,
  Store,
  Sun,
  Truck,
  User,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useLocation } from '../context/LocationContext.jsx';
import { useSocket } from '../context/SocketContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { getUserInitials } from './AccountDrawer.jsx';
import { getHomePathForRole } from './ProtectedRoute.jsx';

export default function Navbar() {
  const { user, logout, openAccountDrawer } = useAuth();
  const { itemsCount, openDrawer } = useCart();
  const { connected } = useSocket();
  const { coords, refreshLocation } = useLocation();
  const { isLight, toggleTheme } = useTheme();
  const [avatarFailed, setAvatarFailed] = useState(false);

  useEffect(() => {
    setAvatarFailed(false);
  }, [user?.avatarUrl]);
  const navigate = useNavigate();
  const [installPrompt, setInstallPrompt] = useState(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    function handleBeforeInstall(e) {
      e.preventDefault();
      setInstallPrompt(e);
    }

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
  }, []);

  async function handleInstallApp() {
    if (!installPrompt) return;
    await installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
    setMobileOpen(false);
  }

  function handleLogout() {
    setMobileOpen(false);
    logout();
    navigate('/login');
  }

  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0A0A0B]/90 backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
        <Link
          to={getHomePathForRole(user?.role)}
          onClick={() => setMobileOpen(false)}
          className="group flex min-w-0 items-center gap-2.5"
        >
          <img
            src="/logo.png"
            alt="RationWala logo"
            className="h-10 w-10 shrink-0 rounded-full object-cover shadow-md ring-1 ring-[#D4AF37]/40 transition group-hover:scale-105 group-hover:ring-[#D4AF37]"
          />
          <div className="flex min-w-0 items-center gap-2">
            <span className="truncate font-serif text-lg font-bold tracking-wide sm:text-xl">
              <span className="rw-wordmark-ration text-[#F5F2EB]">Ration</span>
              <span className="text-[#F58220]">Wala</span>
            </span>
            {user && (
              <span
                title={connected ? 'Live real-time updates connected' : 'Connecting live updates...'}
                className={`hidden items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider sm:inline-flex ${
                  connected
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
                    : 'border-white/10 bg-white/5 text-stone-400'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    connected ? 'bg-emerald-400' : 'bg-stone-500'
                  }`}
                />
                {connected ? 'Live' : 'Sync'}
              </span>
            )}
            {user && (
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  refreshLocation(user.role === 'shopkeeper');
                }}
                title={coords ? `GPS active (${coords.lat.toFixed(3)}, ${coords.lng.toFixed(3)}) — click to refresh` : 'Tap to connect GPS location'}
                className={`hidden items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider lg:inline-flex ${
                  coords
                    ? 'border-[#D4AF37]/30 bg-[#D4AF37]/10 text-[#D4AF37]'
                    : 'border-white/10 bg-white/5 text-stone-400 hover:border-[#D4AF37]/40'
                }`}
              >
                <MapPin className="h-2.5 w-2.5" />
                {coords ? 'GPS' : 'Use my location'}
              </button>
            )}
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-3 text-xs font-medium tracking-wide md:flex">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isLight ? 'Switch to Dark Gold theme' : 'Switch to Light Blinkit theme'}
            title={isLight ? 'Switch to Dark Gold theme' : 'Switch to Fresh Light theme'}
            className="flex items-center gap-1.5 rounded-full border border-white/15 bg-[#141418] px-3 py-1.5 text-xs font-semibold text-stone-200 transition hover:border-[#D4AF37]"
          >
            {isLight ? (
              <>
                <Moon className="h-3.5 w-3.5 text-[#1B5E3A]" />
                <span>Dark Mode</span>
              </>
            ) : (
              <>
                <Sun className="h-3.5 w-3.5 text-[#D4AF37]" />
                <span>Light Mode</span>
              </>
            )}
          </button>

          {installPrompt && (
            <button
              type="button"
              onClick={handleInstallApp}
              className="flex items-center gap-1.5 rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-3 py-1.5 text-[#D4AF37] transition hover:bg-[#D4AF37] hover:text-black"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Install</span>
            </button>
          )}

          {(!user || user.role === 'customer') && (
            <>
              <Link
                to="/"
                className="rounded-full px-3 py-1.5 uppercase tracking-wider text-stone-300 transition hover:text-[#D4AF37]"
              >
                Shops
              </Link>
              {user && (
                <Link
                  to="/orders"
                  className="flex items-center gap-1.5 rounded-full px-3 py-1.5 uppercase tracking-wider text-stone-300 transition hover:text-[#D4AF37]"
                >
                  <ShoppingBag className="h-3.5 w-3.5" />
                  <span>Orders</span>
                </Link>
              )}
              <button
                type="button"
                onClick={openDrawer}
                className="flex items-center gap-2 rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-3.5 py-1.5 text-[#F5F2EB] transition hover:border-[#D4AF37] hover:bg-[#D4AF37] hover:text-black"
              >
                <ShoppingBag className="h-3.5 w-3.5" />
                <span className="uppercase tracking-wider">Bag</span>
                {itemsCount > 0 && (
                  <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-[#D4AF37] px-1 text-[10px] font-bold text-black">
                    {itemsCount}
                  </span>
                )}
              </button>
            </>
          )}

          {user?.role === 'shopkeeper' && (
            <Link
              to="/shopkeeper"
              className="flex items-center gap-1.5 rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-3.5 py-1.5 uppercase tracking-wider text-[#D4AF37] transition hover:bg-[#D4AF37] hover:text-black"
            >
              <Store className="h-3.5 w-3.5" />
              <span>Atelier</span>
            </Link>
          )}

          {user?.role === 'delivery' && (
            <Link
              to="/delivery"
              className="flex items-center gap-1.5 rounded-full border border-sky-400/30 bg-sky-500/10 px-3.5 py-1.5 uppercase tracking-wider text-sky-300 transition hover:bg-sky-500/20"
            >
              <Truck className="h-3.5 w-3.5" />
              <span>Deliveries</span>
            </Link>
          )}

          {user ? (
            <div className="flex items-center gap-2 border-l border-white/10 pl-3">
              <button
                type="button"
                onClick={() => openAccountDrawer('orders')}
                aria-label="Open profile panel"
                title="Open profile, past orders & settings"
                className="group flex items-center gap-2 rounded-full border border-[#D4AF37]/35 bg-[#141418] py-1 pl-1 pr-3 text-xs text-[#F5F2EB] transition hover:border-[#D4AF37] hover:bg-[#D4AF37]/10"
              >
                <span className="relative flex h-7 w-7 items-center justify-center overflow-hidden rounded-full border border-[#D4AF37]/50 bg-[#D4AF37]/15 font-serif text-[11px] font-bold text-[#D4AF37] transition group-hover:bg-[#D4AF37] group-hover:text-black">
                  {user.avatarUrl && !avatarFailed ? (
                    <img
                      src={user.avatarUrl}
                      alt={user.name}
                      onError={() => setAvatarFailed(true)}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    getUserInitials(user.name)
                  )}
                  {!user.email && (
                    <span
                      title="Link your email in Profile"
                      className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border border-[#0A0A0B] bg-amber-400"
                    />
                  )}
                </span>
                <span className="max-w-[110px] truncate font-medium">{user.name}</span>
                <ChevronRight className="h-3.5 w-3.5 text-stone-400 transition group-hover:translate-x-0.5 group-hover:text-[#D4AF37]" />
              </button>
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Sign Out"
                title="Sign Out"
                className="flex items-center gap-1.5 rounded-full border border-white/15 px-3 py-1.5 text-stone-300 transition hover:border-white/30 hover:text-white"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                to="/login"
                className="rounded-full px-3 py-1.5 uppercase tracking-wider text-stone-300 transition hover:text-white"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                className="rw-nav-signup-outline rounded-full border border-[#D4AF37] bg-transparent px-4 py-1.5 font-semibold uppercase tracking-wider text-[#D4AF37] transition hover:bg-[#D4AF37] hover:text-black"
              >
                Sign Up
              </Link>
            </div>
          )}
        </nav>

        {/* Mobile Compact Actions */}
        <div className="flex shrink-0 items-center gap-2 md:hidden">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isLight ? 'Switch to Dark theme' : 'Switch to Light theme'}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-[#141417] text-stone-200"
          >
            {isLight ? (
              <Moon className="h-4 w-4 text-[#1B5E3A]" />
            ) : (
              <Sun className="h-4 w-4 text-[#D4AF37]" />
            )}
          </button>
          {(!user || user.role === 'customer') && (
            <button
              type="button"
              onClick={openDrawer}
              className="flex items-center gap-1.5 rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-3 py-1.5 text-xs font-medium text-[#F5F2EB]"
            >
              <ShoppingBag className="h-3.5 w-3.5 text-[#D4AF37]" />
              <span>{itemsCount}</span>
            </button>
          )}
          {user && (
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                openAccountDrawer('orders');
              }}
              aria-label="Open profile panel"
              className="relative flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border border-[#D4AF37]/50 bg-[#D4AF37]/15 font-serif text-xs font-bold text-[#D4AF37] transition hover:bg-[#D4AF37] hover:text-black"
            >
              {user.avatarUrl && !avatarFailed ? (
                <img
                  src={user.avatarUrl}
                  alt={user.name}
                  onError={() => setAvatarFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                getUserInitials(user.name)
              )}
              {!user.email && (
                <span
                  title="Link your email in Profile"
                  className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border border-[#0A0A0B] bg-amber-400"
                />
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label="Toggle menu"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-[#141417] text-stone-200"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Drawer */}
      {mobileOpen && (
        <div className="border-t border-white/10 bg-[#111114] px-4 py-4 md:hidden">
          <div className="flex flex-col gap-2 text-sm">
            {user && (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  openAccountDrawer('orders');
                }}
                className="mb-1 flex items-center justify-between rounded-xl border border-[#D4AF37]/25 bg-[#18181D] px-3 py-2.5 text-left text-xs"
              >
                <span className="flex items-center gap-2 text-stone-200">
                  <User className="h-3.5 w-3.5 text-[#D4AF37]" />
                  <span>
                    {user.name} ({user.role})
                  </span>
                </span>
                <span className={connected ? 'text-emerald-400' : 'text-stone-400'}>
                  {connected ? '● Live' : '● Sync'}
                </span>
              </button>
            )}

            {user && (
              <div className="grid grid-cols-3 gap-1.5 pb-1">
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    openAccountDrawer('orders');
                  }}
                  className="flex items-center justify-center gap-1 rounded-xl border border-white/10 bg-white/5 px-2 py-2 text-xs text-stone-200"
                >
                  <Package className="h-3.5 w-3.5 text-[#D4AF37]" />
                  Orders
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    openAccountDrawer('profile');
                  }}
                  className="flex items-center justify-center gap-1 rounded-xl border border-white/10 bg-white/5 px-2 py-2 text-xs text-stone-200"
                >
                  <User className="h-3.5 w-3.5 text-[#D4AF37]" />
                  Profile
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    openAccountDrawer('settings');
                  }}
                  className="flex items-center justify-center gap-1 rounded-xl border border-white/10 bg-white/5 px-2 py-2 text-xs text-stone-200"
                >
                  <Settings className="h-3.5 w-3.5 text-[#D4AF37]" />
                  Settings
                </button>
              </div>
            )}

            {(!user || user.role === 'customer') && (
              <>
                <Link
                  to="/"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl px-3 py-2 text-stone-200 hover:bg-white/5"
                >
                  Browse Local Shops
                </Link>
                {user && (
                  <Link
                    to="/orders"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-xl px-3 py-2 text-stone-200 hover:bg-white/5"
                  >
                    My Orders
                  </Link>
                )}
              </>
            )}

            {user?.role === 'shopkeeper' && (
              <Link
                to="/shopkeeper"
                onClick={() => setMobileOpen(false)}
                className="rounded-xl bg-[#D4AF37]/10 px-3 py-2 font-medium text-[#D4AF37]"
              >
                Shop Atelier Dashboard
              </Link>
            )}

            {user?.role === 'delivery' && (
              <Link
                to="/delivery"
                onClick={() => setMobileOpen(false)}
                className="rounded-xl bg-sky-500/10 px-3 py-2 font-medium text-sky-300"
              >
                Rider Deliveries Panel
              </Link>
            )}

            {installPrompt && (
              <button
                type="button"
                onClick={handleInstallApp}
                className="flex items-center gap-2 rounded-xl border border-[#D4AF37]/30 px-3 py-2 text-left text-[#D4AF37]"
              >
                <Download className="h-4 w-4" />
                Install RationWala App
              </button>
            )}

            {user ? (
              <button
                type="button"
                onClick={handleLogout}
                className="mt-1 flex items-center gap-2 rounded-xl border border-white/10 px-3 py-2 text-left text-stone-300"
              >
                <LogOut className="h-4 w-4" />
                Sign Out
              </button>
            ) : (
              <div className="mt-1 grid grid-cols-2 gap-2">
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-full border border-white/15 py-2 text-center text-xs font-semibold text-stone-200"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-full bg-[#D4AF37] py-2 text-center text-xs font-bold text-black"
                >
                  Sign Up
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
