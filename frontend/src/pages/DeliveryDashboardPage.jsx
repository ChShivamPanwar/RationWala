import {
  CheckCircle2,
  Crosshair,
  MapPin,
  Phone,
  Radio,
  RefreshCw,
  ShieldCheck,
  Store,
  Trash2,
  Truck,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import api, { getErrorMessage } from '../api/client.js';
import LiveTrackingMap from '../components/LiveTrackingMap.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useLocation } from '../context/LocationContext.jsx';
import { useSocket } from '../context/SocketContext.jsx';
import { playOrderChime } from '../utils/sound.js';

export default function DeliveryDashboardPage() {
  const { user } = useAuth();
  const { socket } = useSocket();
  const { coords, lastSyncedAt, refreshLocation } = useLocation();

  const [isAvailable, setIsAvailable] = useState(Boolean(user?.isAvailable));
  const [orders, setOrders] = useState([]);
  const [otpInputs, setOtpInputs] = useState({});
  const [cashInputs, setCashInputs] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function loadDeliveries() {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/orders/delivery');
      setOrders(res.data.orders || []);
    } catch (err) {
      setError(getErrorMessage(err, 'Could not load assigned deliveries'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDeliveries();
  }, []);

  useEffect(() => {
    if (!socket) return;

    function upsertOrder(incoming, isNewAssignment) {
      if (isNewAssignment) {
        playOrderChime();
        setNotice('New delivery assigned by your shopkeeper!');
        setTimeout(() => setNotice(''), 4000);
      }
      setOrders((prev) => {
        const exists = prev.some((o) => o._id === incoming._id);
        return exists
          ? prev.map((o) => (o._id === incoming._id ? incoming : o))
          : [incoming, ...prev];
      });
    }

    const onAssigned = (order) => upsertOrder(order, true);
    const onUpdated = (order) => upsertOrder(order, false);

    socket.on('order:assigned', onAssigned);
    socket.on('order:updated', onUpdated);
    return () => {
      socket.off('order:assigned', onAssigned);
      socket.off('order:updated', onUpdated);
    };
  }, [socket]);

  async function handleToggleAvailability() {
    setError('');
    try {
      const res = await api.patch('/auth/availability');
      setIsAvailable(Boolean(res.data.user.isAvailable));
      setNotice(
        res.data.user.isAvailable ? 'You are now AVAILABLE for deliveries' : 'You are now OFFLINE'
      );
      setTimeout(() => setNotice(''), 3000);
    } catch (err) {
      setError(getErrorMessage(err, 'Could not update availability'));
    }
  }

  async function handleDeliver(e, orderId) {
    e.preventDefault();
    setError('');
    const otp = String(otpInputs[orderId] || '').trim();
    if (!/^[0-9]{4}$/.test(otp)) {
      setError("Enter the customer's 4-digit numeric delivery OTP.");
      return;
    }
    const cashCollected = cashInputs[orderId] !== undefined ? cashInputs[orderId] : true;

    try {
      await api.patch(`/orders/${orderId}/deliver`, { otp, cashCollected });
      setNotice('Delivery confirmed!');
      setTimeout(() => setNotice(''), 3000);
      await loadDeliveries();
    } catch (err) {
      setError(getErrorMessage(err, 'Could not confirm delivery'));
    }
  }

  async function handleDeletePastDelivery(orderId) {
    if (!window.confirm('Delete this completed delivery from your history?')) return;
    setError('');
    try {
      await api.delete(`/orders/${orderId}`);
      setOrders((prev) => prev.filter((o) => o._id !== orderId));
      setNotice('Completed delivery removed from your history');
      setTimeout(() => setNotice(''), 3000);
    } catch (err) {
      setError(getErrorMessage(err, 'Could not delete past delivery'));
    }
  }

  const activeOrders = orders.filter((o) => o.status !== 'delivered' && o.status !== 'cancelled');
  const completedOrders = orders.filter((o) => o.status === 'delivered');
  const totalCashHeld = completedOrders
    .filter((o) => o.cashCollected)
    .reduce((sum, o) => sum + o.totalAmount, 0);

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Rider Header */}
      <section className="rounded-3xl border border-white/10 bg-gradient-to-br from-[#16161B] to-[#101014] p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#D4AF37]/30 bg-[#D4AF37]/10 text-[#D4AF37]">
              <Truck className="h-6 w-6" />
            </span>
            <div>
              <h1 className="font-serif text-2xl font-semibold text-[#F5F2EB]">
                Rider Dispatch • {user?.name}
              </h1>
              <p className="mt-0.5 text-xs text-stone-400">
                Active Assigned: <strong className="text-[#F5F2EB]">{activeOrders.length}</strong> •
                COD Cash to Settle:{' '}
                <strong className="text-[#D4AF37]">₹{totalCashHeld}</strong>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={async () => {
                const pos = await refreshLocation();
                if (pos) {
                  setNotice('Live GPS location broadcast to customers!');
                  setTimeout(() => setNotice(''), 3000);
                }
              }}
              className={`flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold transition ${
                coords
                  ? 'border-[#D4AF37]/40 bg-[#D4AF37]/10 text-[#D4AF37] hover:bg-[#D4AF37] hover:text-black'
                  : 'border-amber-500/40 bg-amber-500/10 text-amber-300'
              }`}
            >
              {coords ? (
                <Radio className="h-3.5 w-3.5 animate-pulse" />
              ) : (
                <Crosshair className="h-3.5 w-3.5" />
              )}
              {coords ? 'Ping Live GPS' : 'Enable GPS'}
            </button>
            <button
              type="button"
              onClick={loadDeliveries}
              className="flex items-center gap-1.5 rounded-full border border-white/15 bg-[#1A1A1F] px-3.5 py-2 text-xs font-semibold text-stone-200 hover:border-[#D4AF37]/50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
            <button
              type="button"
              onClick={handleToggleAvailability}
              className={`rounded-full border px-4 py-2 text-xs font-bold uppercase tracking-wider transition ${
                isAvailable
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                  : 'border-white/15 bg-white/5 text-stone-400 hover:bg-white/10'
              }`}
            >
              {isAvailable ? 'Status: AVAILABLE' : 'Status: OFFLINE'}
            </button>
          </div>
        </div>
      </section>

      {error && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          <span>{error}</span>
          <button
            type="button"
            onClick={loadDeliveries}
            className="inline-flex items-center gap-1.5 rounded-full border border-red-400/40 bg-red-500/15 px-3.5 py-1 text-xs font-semibold text-red-200 hover:bg-red-500 hover:text-white"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      )}
      {notice && (
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
          {notice}
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="h-48 animate-pulse rounded-2xl border border-white/10 bg-[#141417]"
            />
          ))}
        </div>
      ) : (
        <>
          <section className="space-y-4">
            <h2 className="font-serif text-xl font-semibold text-[#F5F2EB]">
              Active Deliveries ({activeOrders.length})
            </h2>

            {activeOrders.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-white/15 bg-[#141417] p-10 text-center text-sm text-stone-400">
                No active deliveries assigned by your shopkeeper right now.
              </div>
            ) : (
              activeOrders.map((order) => (
                <div
                  key={order._id}
                  className="rounded-2xl border border-white/10 bg-[#141417] p-5"
                >
                  <div className="grid gap-5 sm:grid-cols-2">
                    <div className="space-y-2 text-sm">
                      <p className="flex items-center gap-2 font-semibold text-[#F5F2EB]">
                        <Store className="h-4 w-4 text-[#D4AF37]" />
                        Pickup: {order.shopId?.name}
                      </p>
                      <p className="text-xs text-stone-400">{order.shopId?.address}</p>

                      <p className="mt-4 flex items-center gap-2 font-semibold text-[#F5F2EB]">
                        <MapPin className="h-4 w-4 text-sky-400" />
                        Drop: {order.customerId?.name}
                      </p>
                      <p className="text-xs text-stone-300">
                        {order.address.street} —{' '}
                        <strong className="text-[#D4AF37]">
                          Landmark: {order.address.landmark}
                        </strong>
                      </p>
                      <a
                        href={`tel:${order.address.phone}`}
                        className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-3.5 py-1.5 text-xs font-semibold text-[#D4AF37] hover:bg-[#D4AF37] hover:text-black"
                      >
                        <Phone className="h-3.5 w-3.5" />
                        Call Customer: {order.address.phone}
                      </a>
                    </div>

                    <div className="rounded-2xl border border-white/10 bg-[#0A0A0B]/70 p-4">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                        Items &amp; Collection
                      </p>
                      <ul className="mt-1.5 space-y-1 text-xs text-stone-300">
                        {order.items.map((item, idx) => (
                          <li key={idx}>
                            {item.qty}× {item.name}
                          </li>
                        ))}
                      </ul>
                      <p className="mt-3 text-base font-bold text-[#D4AF37]">
                        Collect: ₹{order.totalAmount} ({order.paymentMethod})
                      </p>

                      <form noValidate onSubmit={(e) => handleDeliver(e, order._id)} className="mt-4 space-y-2.5">
                        <input
                          type="text"
                          inputMode="numeric"
                          required
                          maxLength={4}
                          placeholder="4-digit OTP"
                          value={otpInputs[order._id] || ''}
                          onChange={(e) =>
                            setOtpInputs((prev) => ({
                              ...prev,
                              [order._id]: e.target.value.replace(/\D/g, '').slice(0, 4),
                            }))
                          }
                          className="w-full rounded-xl border border-white/15 bg-[#1A1A1F] px-3.5 py-2 text-sm text-[#F5F2EB] placeholder:text-stone-500 focus:border-[#D4AF37] focus:outline-none"
                        />

                        {order.paymentMethod === 'COD' && (
                          <label className="flex cursor-pointer items-center gap-2 text-xs text-stone-300">
                            <input
                              type="checkbox"
                              checked={
                                cashInputs[order._id] !== undefined ? cashInputs[order._id] : true
                              }
                              onChange={(e) =>
                                setCashInputs((prev) => ({
                                  ...prev,
                                  [order._id]: e.target.checked,
                                }))
                              }
                              className="h-4 w-4 accent-[#D4AF37]"
                            />
                            Collected ₹{order.totalAmount} cash from customer
                          </label>
                        )}

                        <button
                          type="submit"
                          className="flex w-full items-center justify-center gap-1.5 rounded-full bg-[#D4AF37] py-2.5 text-xs font-bold uppercase tracking-wider text-black transition hover:bg-[#E5C158]"
                        >
                          <ShieldCheck className="h-4 w-4" />
                          Verify OTP &amp; Complete Delivery
                        </button>
                      </form>
                    </div>
                  </div>

                  {/* Live Route Map for Delivery Partner */}
                  <LiveTrackingMap
                    shopLocation={order.shopId?.location}
                    customerLocation={order.customerLocation}
                    riderLocation={coords || order.riderLocation}
                    riderName={user?.name || 'You'}
                    shopName={order.shopId?.name || 'Pickup Shop'}
                  />
                </div>
              ))
            )}
          </section>

          {completedOrders.length > 0 && (
            <section className="space-y-2.5">
              <h2 className="font-serif text-lg font-semibold text-[#F5F2EB]">
                Completed Deliveries ({completedOrders.length})
              </h2>
              <div className="divide-y divide-white/10 rounded-2xl border border-white/10 bg-[#141417]">
                {completedOrders.map((order) => (
                  <div key={order._id} className="flex items-center justify-between p-4 text-sm">
                    <div>
                      <p className="font-medium text-[#F5F2EB]">
                        {order.customerId?.name} ({order.address.landmark})
                      </p>
                      <p className="text-xs text-stone-500">
                        {new Date(order.updatedAt).toLocaleString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 text-right">
                      <div>
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Delivered
                        </span>
                        <p className="text-xs font-bold text-[#D4AF37]">
                          ₹{order.totalAmount} {order.cashCollected ? '(Cash Collected)' : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeletePastDelivery(order._id)}
                        title="Delete past delivery"
                        className="inline-flex items-center gap-1 rounded-full border border-red-500/35 bg-red-500/10 px-2.5 py-1.5 text-xs font-semibold text-red-300 transition hover:bg-red-500 hover:text-white"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
