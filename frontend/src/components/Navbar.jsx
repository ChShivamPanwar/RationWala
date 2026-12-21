import { Download, LogOut, ShoppingBag, Store, Truck, User } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useSocket } from '../context/SocketContext.jsx';

export default function Navbar() {
  const { user, logout } = useAuth();
  const { itemsCount, openDrawer } = useCart();
  const { connected } = useSocket();
  const navigate = useNavigate();
  const [installPrompt, setInstallPrompt] = useState(null);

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
  }

  function handleLogout() {
    logout();
    navigate('/login');
  }

  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0A0A0B]/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
        <Link to="/" className="group flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/10 font-serif text-sm font-bold text-[#D4AF37] transition group-hover:bg-[#D4AF37] group-hover:text-black">
            RW
          </span>
          <div className="flex items-center gap-2">
            <span className="font-serif text-xl font-semibold tracking-wide text-[#F5F2EB]">
              RationWala
            </span>
            {user && (
              <span
                title={connected ? 'Live real-time updates connected' : 'Connecting live updates...'}
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider ${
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
          </div>
        </Link>

        <nav className="flex items-center gap-2 sm:gap-4 text-xs font-medium tracking-wide">
          {installPrompt && (
            <button
              type="button"
              onClick={handleInstallApp}
              className="flex items-center gap-1.5 rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-3 py-1.5 text-[#D4AF37] transition hover:bg-[#D4AF37] hover:text-black"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Install</span>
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
                  <span className="hidden sm:inline">Orders</span>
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
              <span className="hidden items-center gap-1.5 text-xs text-stone-400 sm:flex">
                <User className="h-3.5 w-3.5 text-[#D4AF37]" />
                {user.name}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="flex items-center gap-1.5 rounded-full border border-white/15 px-3 py-1.5 text-stone-300 transition hover:border-white/30 hover:text-white"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sign Out</span>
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
                className="rounded-full bg-[#D4AF37] px-4 py-1.5 font-semibold uppercase tracking-wider text-black transition hover:bg-[#E5C158]"
              >
                Join
              </Link>
            </div>
          )}
        </nav>
      </div>
    </header>
  );
}
