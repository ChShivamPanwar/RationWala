import { Phone, RefreshCw, ShieldCheck, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getErrorMessage } from '../api/client.js';
import LiveTrackingMap from '../components/LiveTrackingMap.jsx';
import { useLocation } from '../context/LocationContext.jsx';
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
  const { coords } = useLocation();
  const [orders, setOrders] = useState([]);
  const [liveMeta, setLiveMeta] = useState({});
  const [deletingId, setDeletingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function handleDeletePastOrder(orderId) {
    if (!window.confirm('Delete this past order from your order history?')) return;
    setDeletingId(orderId);
    setError('');
    try {
      await api.delete(`/orders/${orderId}`);
      setOrders((prev) => prev.filter((o) => o._id !== orderId));
    } catch (err) {
      setError(getErrorMessage(err, 'Could not delete past order'));
    } finally {
      setDeletingId(null);
    }
  }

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
      setOrders((prev) => prev.map((o) => (o._id === updated._id ? updated : o)));
    }

    function handleOrderLocation(payload) {
      if (!payload?.orderId) return;
      setLiveMeta((prev) => ({
        ...prev,
        [payload.orderId]: {
          distanceKm: payload.distanceKm,
          etaMinutes: payload.etaMinutes,
        },
      }));
      setOrders((prev) =>
        prev.map((o) =>
          o._id === payload.orderId ? { ...o, riderLocation: payload.riderLocation } : o
        )
      );
    }

    socket.on('order:updated', handleOrderUpdated);
    socket.on('order:location', handleOrderLocation);
    return () => {
      socket.off('order:updated', handleOrderUpdated);
      socket.off('order:location', handleOrderLocation);
    };
  }, [socket]);

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#D4AF37]">
            Live Order Tracking
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-[#F5F2EB]">My Orders</h1>
          <p className="text-sm text-stone-400">
            Status updates automatically in real time. Share your 4-digit OTP with the rider on
            arrival.
          </p>
        </div>
        <button
          type="button"
          onClick={loadOrders}
          className="flex min-h-[38px] items-center gap-1.5 rounded-full border border-white/15 bg-[#141417] px-4 py-2 text-xs font-semibold text-stone-200 transition hover:border-[#D4AF37]/50"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </button>
      </div>

      {error && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
          <span>{error}</span>
          <button
            type="button"
            onClick={loadOrders}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-red-400/40 bg-red-500/15 px-4 py-1.5 text-xs font-semibold text-red-200 transition hover:bg-red-500 hover:text-white"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="h-52 animate-pulse rounded-2xl border border-white/10 bg-[#141417]"
            />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-white/15 bg-[#141417] p-12 text-center">
          <p className="font-serif text-lg text-[#F5F2EB]">You haven&apos;t placed any orders yet.</p>
          <Link
            to="/"
            className="mt-5 inline-block rounded-full bg-[#D4AF37] px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-black"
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
                className="rounded-2xl border border-white/10 bg-[#141417] p-5 sm:p-6"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-serif text-xl font-semibold text-[#F5F2EB]">
                      {order.shopId?.name || 'Local Shop'}
                    </h2>
                    <p className="mt-0.5 text-xs text-stone-400">
                      {new Date(order.createdAt).toLocaleString()} • {order.paymentMethod}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {order.status !== 'delivered' && order.status !== 'cancelled' && (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-3.5 py-1 text-xs font-bold text-[#D4AF37]">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        OTP: {order.deliveryOtp}
                      </span>
                    )}
                    <span
                      className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                        order.status === 'cancelled'
                          ? 'border-red-500/30 bg-red-500/10 text-red-400'
                          : order.status === 'delivered'
                            ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
                            : 'border-amber-500/30 bg-amber-500/10 text-amber-300'
                      }`}
                    >
                      {LABELS[order.status] || order.status}
                    </span>
                    {['delivered', 'cancelled'].includes(order.status) && (
                      <button
                        type="button"
                        disabled={deletingId === order._id}
                        onClick={() => handleDeletePastOrder(order._id)}
                        className="inline-flex items-center gap-1 rounded-full border border-red-500/35 bg-red-500/10 px-3 py-1 text-xs font-semibold text-red-300 transition hover:bg-red-500 hover:text-white disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        {deletingId === order._id ? 'Deleting...' : 'Delete'}
                      </button>
                    )}
                  </div>
                </div>

                {/* Progress Bar */}
                {order.status !== 'cancelled' && (
                  <div className="mt-5 grid grid-cols-5 gap-2">
                    {STEPS.map((step, idx) => (
                      <div key={step} className="text-center">
                        <div
                          className={`h-1.5 rounded-full transition-colors ${
                            idx <= currentStepIdx ? 'bg-[#D4AF37]' : 'bg-white/10'
                          }`}
                        />
                        <p className="mt-1.5 text-[11px] text-stone-400">{LABELS[step]}</p>
                      </div>
                    ))}
                  </div>
                )}

                {/* Items & Delivery Man */}
                <div className="mt-5 grid gap-4 border-t border-white/10 pt-4 text-sm sm:grid-cols-2">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                      Items
                    </p>
                    <ul className="mt-1.5 space-y-1 text-stone-300">
                      {order.items.map((item, idx) => (
                        <li key={idx}>
                          {item.qty}× {item.name} —{' '}
                          <span className="text-stone-400">₹{item.price * item.qty}</span>
                        </li>
                      ))}
                    </ul>
                    <p className="mt-3 font-bold text-[#D4AF37]">
                      Total: ₹{order.totalAmount}
                      {order.cashCollected ? ' (Paid Cash)' : ''}
                    </p>
                  </div>

                  <div className="text-xs text-stone-400">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                      Delivery Details
                    </p>
                    <p className="mt-1.5 text-stone-300">
                      {order.address.street} ({order.address.landmark})
                    </p>
                    {order.deliveryManId ? (
                      <p className="mt-2.5 flex items-center gap-2 font-medium text-[#F5F2EB]">
                        Rider: {order.deliveryManId.name} •{' '}
                        <a
                          href={`tel:${order.deliveryManId.phone}`}
                          className="inline-flex items-center gap-1 text-[#D4AF37] underline"
                        >
                          <Phone className="h-3 w-3" />
                          {order.deliveryManId.phone}
                        </a>
                      </p>
                    ) : (
                      <p className="mt-2.5 text-stone-500">
                        Waiting for shopkeeper to assign their delivery rider.
                      </p>
                    )}
                  </div>
                </div>

                {/* Live Delivery Tracking Map + Real-Time ETA for active orders */}
                {order.status !== 'delivered' && order.status !== 'cancelled' && (
                  <LiveTrackingMap
                    shopLocation={order.shopId?.location}
                    customerLocation={
                      order.customerLocation?.lat ? order.customerLocation : coords
                    }
                    riderLocation={
                      order.riderLocation?.lat
                        ? order.riderLocation
                        : order.deliveryManId?.location
                    }
                    liveDistanceKm={liveMeta[order._id]?.distanceKm}
                    liveEtaMinutes={liveMeta[order._id]?.etaMinutes}
                    riderName={order.deliveryManId?.name || 'Delivery Partner'}
                    shopName={order.shopId?.name || 'Local Shop'}
                  />
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
