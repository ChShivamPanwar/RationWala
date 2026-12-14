import { Store, Truck } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export default function RoleStarterPage({ role }) {
  const { user } = useAuth();
  const isShopkeeper = role === 'shopkeeper';

  return (
    <div className="mx-auto mt-10 max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
        {isShopkeeper ? <Store className="h-6 w-6" /> : <Truck className="h-6 w-6" />}
      </div>
      <h1 className="mt-4 text-xl font-bold text-slate-900">
        {isShopkeeper ? 'Shopkeeper Dashboard' : 'Delivery Rider Panel'}
      </h1>
      <p className="mt-2 text-sm text-slate-600">
        Signed in as <strong>{user?.name}</strong> ({user?.role}).
      </p>
      <p className="mt-3 rounded-xl bg-amber-50 p-3 text-xs text-amber-800">
        {isShopkeeper
          ? 'Phase 3 will build this full dashboard: create your shop, toggle Open/Closed, manage products, add your own delivery riders, and assign orders.'
          : 'Phase 3 will build this rider view: see assigned orders from your shopkeeper, call customers, and verify the 4-digit OTP + COD cash collected.'}
      </p>
    </div>
  );
}
