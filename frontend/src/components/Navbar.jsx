import { Download, LogOut, ShoppingBag, ShoppingCart, Store, Truck, User } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useSocket } from '../context/SocketContext.jsx';

export default function Navbar() {
  const { user, logout } = useAuth();
  const { itemsCount } = useCart();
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
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
        <Link to="/" className="flex items-center gap-2 text-lg font-bold text-emerald-700">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white">
            <Store className="h-5 w-5" />
          </span>
          <span>RationWala</span>
          {user && (
            <span
              title={connected ? 'Live real-time updates connected' : 'Connecting live updates...'}
              className={`ml-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                connected ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  connected ? 'bg-emerald-500' : 'bg-slate-400'
                }`}
              />
              {connected ? 'Live' : 'Sync'}
            </span>
          )}
        </Link>

        <nav className="flex items-center gap-2 sm:gap-3 text-sm font-medium">
          {installPrompt && (
            <button
              type="button"
              onClick={handleInstallApp}
              className="flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Install App</span>
            </button>
          )}

          {(!user || user.role === 'customer') && (
            <>
              <Link
                to="/"
                className="rounded-lg px-2.5 py-1.5 text-slate-700 hover:bg-slate-100"
              >
                Shops
              </Link>
              {user && (
                <Link
                  to="/orders"
                  className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-slate-700 hover:bg-slate-100"
                >
                  <ShoppingBag className="h-4 w-4" />
                  <span className="hidden sm:inline">My Orders</span>
                </Link>
              )}
              <Link
                to="/cart"
                className="relative flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-1.5 text-emerald-700 hover:bg-emerald-100"
              >
                <ShoppingCart className="h-4 w-4" />
                <span>Cart</span>
                {itemsCount > 0 && (
                  <span className="rounded-full bg-emerald-600 px-1.5 py-0.5 text-xs font-bold text-white">
                    {itemsCount}
                  </span>
                )}
              </Link>
            </>
          )}

          {user?.role === 'shopkeeper' && (
            <Link
              to="/shopkeeper"
              className="flex items-center gap-1.5 rounded-lg bg-amber-50 px-3 py-1.5 text-amber-800 hover:bg-amber-100"
            >
              <Store className="h-4 w-4" />
              <span>Shop Dashboard</span>
            </Link>
          )}

          {user?.role === 'delivery' && (
            <Link
              to="/delivery"
              className="flex items-center gap-1.5 rounded-lg bg-sky-50 px-3 py-1.5 text-sky-800 hover:bg-sky-100"
            >
              <Truck className="h-4 w-4" />
              <span>Deliveries</span>
            </Link>
          )}

          {user ? (
            <div className="flex items-center gap-2 border-l border-slate-200 pl-3">
              <span className="hidden items-center gap-1 text-xs text-slate-600 sm:flex">
                <User className="h-3.5 w-3.5" />
                {user.name}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-slate-600 hover:bg-slate-100"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                to="/login"
                className="rounded-lg px-3 py-1.5 text-slate-700 hover:bg-slate-100"
              >
                Login
              </Link>
              <Link
                to="/register"
                className="rounded-lg bg-emerald-600 px-3 py-1.5 text-white hover:bg-emerald-700"
              >
                Sign Up
              </Link>
            </div>
          )}
        </nav>
      </div>
    </header>
  );
}
