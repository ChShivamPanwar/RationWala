import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import AccountDrawer from './components/AccountDrawer.jsx';
import CartDrawer from './components/CartDrawer.jsx';
import EmailLinkBanner from './components/EmailLinkBanner.jsx';
import Navbar from './components/Navbar.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { CartProvider } from './context/CartContext.jsx';
import { LocationProvider } from './context/LocationContext.jsx';
import { SocketProvider } from './context/SocketContext.jsx';
import { ThemeProvider } from './context/ThemeContext.jsx';
import CartPage from './pages/CartPage.jsx';
import CustomerOrdersPage from './pages/CustomerOrdersPage.jsx';
import DeliveryDashboardPage from './pages/DeliveryDashboardPage.jsx';
import HomePage from './pages/HomePage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import ShopPage from './pages/ShopPage.jsx';
import ShopkeeperDashboardPage from './pages/ShopkeeperDashboardPage.jsx';

/**
 * Enforces strict Role-Based Shopkeeper Access on customer browse routes:
 * Shopkeeper accounts are redirected directly to their own Shop Atelier (/shopkeeper)
 * and cannot browse or access other shops.
 */
function CustomerOrGuestOnly({ children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-16 text-center text-sm text-stone-400">
        Loading workspace...
      </div>
    );
  }
  if (user?.role === 'shopkeeper') {
    return <Navigate to="/shopkeeper" replace />;
  }
  return children;
}

export default function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <AuthProvider>
          <SocketProvider>
            <LocationProvider>
              <CartProvider>
                <div className="relative flex min-h-screen flex-col overflow-x-hidden bg-[#0A0A0B] text-[#F5F2EB]">
                  {/* Subtle ambient spotlight */}
                  <div
                    aria-hidden="true"
                    className="rw-ambient-glow pointer-events-none fixed inset-x-0 top-0 -z-0 h-[420px] bg-[radial-gradient(ellipse_at_top,rgba(212,175,55,0.10),transparent_70%)]"
                  />

                <Navbar />
                <CartDrawer />
                <AccountDrawer />

                <main className="relative z-10 mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
                  <EmailLinkBanner />
                  <Routes>
                    <Route
                      path="/"
                      element={
                        <CustomerOrGuestOnly>
                          <HomePage />
                        </CustomerOrGuestOnly>
                      }
                    />
                    <Route
                      path="/shops/:shopId"
                      element={
                        <CustomerOrGuestOnly>
                          <ShopPage />
                        </CustomerOrGuestOnly>
                      }
                    />
                    <Route
                      path="/cart"
                      element={
                        <CustomerOrGuestOnly>
                          <CartPage />
                        </CustomerOrGuestOnly>
                      }
                    />
                    <Route path="/login" element={<LoginPage />} />
                    <Route path="/register" element={<RegisterPage />} />

                    <Route
                      path="/orders"
                      element={
                        <ProtectedRoute allowedRoles={['customer']}>
                          <CustomerOrdersPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/shopkeeper"
                      element={
                        <ProtectedRoute allowedRoles={['shopkeeper']}>
                          <ShopkeeperDashboardPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/delivery"
                      element={
                        <ProtectedRoute allowedRoles={['delivery']}>
                          <DeliveryDashboardPage />
                        </ProtectedRoute>
                      }
                    />

                    <Route path="*" element={<Navigate to="/" replace />} />
                  </Routes>
                </main>

                <footer className="relative z-10 border-t border-white/10 bg-[#080809] py-8 text-center text-xs text-stone-500">
                  <div className="flex items-center justify-center gap-2.5">
                    <img
                      src="/logo.png"
                      alt="RationWala logo"
                      className="h-9 w-9 rounded-full object-cover ring-1 ring-white/15"
                    />
                    <p className="font-serif text-base font-bold tracking-wide">
                      <span className="rw-wordmark-ration text-[#F5F2EB]">Ration</span>
                      <span className="text-[#F58220]">Wala</span>
                    </p>
                  </div>
                  <p className="mt-2">
                    Hyperlocal commerce powered by neighborhood shopkeepers &amp; their dedicated riders.
                  </p>
                </footer>
              </div>
            </CartProvider>
          </LocationProvider>
        </SocketProvider>
      </AuthProvider>
    </BrowserRouter>
    </ThemeProvider>
  );
}
