import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import AccountDrawer from './components/AccountDrawer.jsx';
import CartDrawer from './components/CartDrawer.jsx';
import EmailLinkBanner from './components/EmailLinkBanner.jsx';
import Navbar from './components/Navbar.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { CartProvider } from './context/CartContext.jsx';
import { SocketProvider } from './context/SocketContext.jsx';
import CartPage from './pages/CartPage.jsx';
import CustomerOrdersPage from './pages/CustomerOrdersPage.jsx';
import DeliveryDashboardPage from './pages/DeliveryDashboardPage.jsx';
import HomePage from './pages/HomePage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import ShopPage from './pages/ShopPage.jsx';
import ShopkeeperDashboardPage from './pages/ShopkeeperDashboardPage.jsx';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <SocketProvider>
          <CartProvider>
            <div className="relative flex min-h-screen flex-col overflow-x-hidden bg-[#0A0A0B] text-[#F5F2EB]">
              {/* Subtle luxury ambient spotlight */}
              <div
                aria-hidden="true"
                className="pointer-events-none fixed inset-x-0 top-0 -z-0 h-[420px] bg-[radial-gradient(ellipse_at_top,rgba(212,175,55,0.10),transparent_70%)]"
              />

              <Navbar />
              <CartDrawer />
              <AccountDrawer />

              <main className="relative z-10 mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
                <EmailLinkBanner />
                <Routes>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/shops/:shopId" element={<ShopPage />} />
                  <Route path="/cart" element={<CartPage />} />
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
                <p className="font-serif text-sm tracking-wide text-stone-300">RationWala</p>
                <p className="mt-1">
                  Hyperlocal commerce powered by neighborhood shopkeepers &amp; their dedicated riders.
                </p>
              </footer>
            </div>
          </CartProvider>
        </SocketProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
