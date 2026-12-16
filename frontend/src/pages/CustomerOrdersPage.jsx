import { Phone, RefreshCw, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getErrorMessage } from '../api/client.js';
import { useSocket } from '../context/SocketContext.jsx';

const STEPS = ['placed', 'accepted', 'packed', 'out_for_delivery', 'delivered'];

const LABELS = {
  placed: 'Placed',
  accepted: 'Accepted',
  packed: 'Packed',
  out_for_delivery: 'Out for Delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

export default function CustomerOrdersPage() {
  const { socket } = useSocket();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadOrders() {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/orders/my');
      setOrders(res.data.orders);
    } catch (err) {
      setError(getErrorMessage(err, 'Could not load your orders'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadOrders();
  }, []);

  useEffect(() => {
    if (!socket) return;

    function handleOrderUpdated(updated) {
      setOrders((prev) =>
        prev.map((o) => (o._id === updated._id ? updated : o))
      );
    }

    socket.on('order:updated', handleOrderUpdated);
    return () => socket.off('order:updated', handleOrderUpdated);
  }, [socket]);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">My Orders</h1>
          <p className="text-sm text-slate-500">
            Track live order progress and share your 4-digit OTP with the rider on delivery.
          </p>
        </div>
        <button
          type="button"
          onClick={loadOrders}
          className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <p className="py-10 text-center text-sm text-slate-500">Loading your orders...</p>
      ) : orders.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="font-medium text-slate-700">You haven&apos;t placed any orders yet.</p>
          <Link
            to="/"
            className="mt-4 inline-block rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white"
          >
            Browse Shops
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const currentStepIdx = STEPS.indexOf(order.status);

            return (
              <div
                key={order._id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">
                      {order.shopId?.name || 'Local Shop'}
                    </h2>
                    <p className="text-xs text-slate-500">
                      {new Date(order.createdAt).toLocaleString()} • {order.paymentMethod}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {order.status !== 'delivered' && order.status !== 'cancelled' && (
                      <span className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        OTP: {order.deliveryOtp}
                      </span>
                    )}
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${
                        order.status === 'cancelled'
                          ? 'bg-red-100 text-red-700'
                          : order.status === 'delivered'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {LABELS[order.status] || order.status}
                    </span>
                  </div>
                </div>

                {/* Progress Bar */}
                {order.status !== 'cancelled' && (
                  <div className="mt-4 grid grid-cols-5 gap-1.5">
                    {STEPS.map((step, idx) => (
                      <div key={step} className="text-center">
                        <div
                          className={`h-1.5 rounded-full ${
                            idx <= currentStepIdx ? 'bg-emerald-600' : 'bg-slate-200'
                          }`}
                        />
                        <p className="mt-1 text-[11px] text-slate-500">{LABELS[step]}</p>
                      </div>
                    ))}
                  </div>
                )}

                {/* Items & Delivery Man */}
                <div className="mt-4 grid gap-3 border-t border-slate-100 pt-3 text-sm sm:grid-cols-2">
                  <div>
                    <p className="text-xs font-semibold uppercase text-slate-400">Items</p>
                    <ul className="mt-1 space-y-0.5 text-slate-700">
                      {order.items.map((item, idx) => (
                        <li key={idx}>
                          {item.qty}× {item.name} — ₹{item.price * item.qty}
                        </li>
                      ))}
                    </ul>
                    <p className="mt-2 font-bold text-slate-900">
                      Total: ₹{order.totalAmount}
                      {order.cashCollected ? ' (Paid Cash)' : ''}
                    </p>
                  </div>

                  <div className="text-xs text-slate-600">
                    <p className="font-semibold uppercase text-slate-400">Delivery Info</p>
                    <p className="mt-1">
                      {order.address.street} ({order.address.landmark})
                    </p>
                    {order.deliveryManId ? (
                      <p className="mt-2 flex items-center gap-1.5 font-medium text-slate-800">
                        Rider: {order.deliveryManId.name} •{' '}
                        <a
                          href={`tel:${order.deliveryManId.phone}`}
                          className="inline-flex items-center gap-1 text-emerald-700 underline"
                        >
                          <Phone className="h-3 w-3" />
                          {order.deliveryManId.phone}
                        </a>
                      </p>
                    ) : (
                      <p className="mt-2 text-slate-400">
                        Waiting for shopkeeper to assign their delivery rider.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
