import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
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
            <div className="min-h-screen bg-slate-50">
              <Navbar />
              <main className="mx-auto max-w-5xl px-4 py-6">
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
            </div>
          </CartProvider>
        </SocketProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
