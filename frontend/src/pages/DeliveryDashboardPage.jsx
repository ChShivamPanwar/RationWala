import { CheckCircle2, MapPin, Phone, RefreshCw, ShieldCheck, Store, Truck } from 'lucide-react';
import { useEffect, useState } from 'react';
import api, { getErrorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useSocket } from '../context/SocketContext.jsx';
import { playOrderChime } from '../utils/sound.js';

export default function DeliveryDashboardPage() {
  const { user } = useAuth();
  const { socket } = useSocket();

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
    const otp = otpInputs[orderId] || '';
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

  const activeOrders = orders.filter((o) => o.status !== 'delivered' && o.status !== 'cancelled');
  const completedOrders = orders.filter((o) => o.status === 'delivered');
  const totalCashHeld = completedOrders
    .filter((o) => o.cashCollected)
    .reduce((sum, o) => sum + o.totalAmount, 0);

  return (
    <div className="space-y-6">
      {/* Rider Header */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-sky-50 text-sky-700">
              <Truck className="h-6 w-6" />
            </span>
            <div>
              <h1 className="text-xl font-bold text-slate-900">Delivery Panel • {user?.name}</h1>
              <p className="text-xs text-slate-500">
                Active Assigned: <strong>{activeOrders.length}</strong> • COD Cash to Settle:{' '}
                <strong className="text-emerald-700">₹{totalCashHeld}</strong>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadDeliveries}
              className="flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
            <button
              type="button"
              onClick={handleToggleAvailability}
              className={`rounded-xl px-4 py-2 text-xs font-bold text-white ${
                isAvailable
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : 'bg-slate-600 hover:bg-slate-700'
              }`}
            >
              {isAvailable ? 'Status: AVAILABLE' : 'Status: OFFLINE'}
            </button>
          </div>
        </div>
      </section>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
          {notice}
        </div>
      )}

      {loading ? (
        <p className="py-10 text-center text-sm text-slate-500">Loading assigned deliveries...</p>
      ) : (
        <>
          {/* Active Deliveries */}
          <section className="space-y-3">
            <h2 className="text-lg font-bold text-slate-900">
              Active Deliveries ({activeOrders.length})
            </h2>

            {activeOrders.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
                No active deliveries assigned by your shopkeeper right now.
              </div>
            ) : (
              activeOrders.map((order) => (
                <div
                  key={order._id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5 text-sm">
                      <p className="flex items-center gap-1.5 font-bold text-slate-900">
                        <Store className="h-4 w-4 text-emerald-700" />
                        Pickup: {order.shopId?.name}
                      </p>
                      <p className="text-xs text-slate-500">{order.shopId?.address}</p>

                      <p className="mt-3 flex items-center gap-1.5 font-bold text-slate-900">
                        <MapPin className="h-4 w-4 text-sky-700" />
                        Drop: {order.customerId?.name}
                      </p>
                      <p className="text-xs text-slate-700">
                        {order.address.street} — <strong>Landmark: {order.address.landmark}</strong>
                      </p>
                      <a
                        href={`tel:${order.address.phone}`}
                        className="mt-1 inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700"
                      >
                        <Phone className="h-3.5 w-3.5" />
                        Call Customer: {order.address.phone}
                      </a>
                    </div>

                    <div className="rounded-xl bg-slate-50 p-4">
                      <p className="text-xs font-semibold uppercase text-slate-400">
                        Items & Collection
                      </p>
                      <ul className="mt-1 space-y-0.5 text-xs text-slate-700">
                        {order.items.map((item, idx) => (
                          <li key={idx}>
                            {item.qty}× {item.name}
                          </li>
                        ))}
                      </ul>
                      <p className="mt-2 text-base font-bold text-slate-900">
                        Collect: ₹{order.totalAmount} ({order.paymentMethod})
                      </p>

                      <form onSubmit={(e) => handleDeliver(e, order._id)} className="mt-3 space-y-2">
                        <input
                          type="text"
                          required
                          maxLength={4}
                          placeholder="Enter customer's 4-digit OTP"
                          value={otpInputs[order._id] || ''}
                          onChange={(e) =>
                            setOtpInputs((prev) => ({ ...prev, [order._id]: e.target.value }))
                          }
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                        />

                        {order.paymentMethod === 'COD' && (
                          <label className="flex items-center gap-2 text-xs text-slate-700">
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
                              className="h-4 w-4 accent-emerald-600"
                            />
                            Collected ₹{order.totalAmount} cash from customer
                          </label>
                        )}

                        <button
                          type="submit"
                          className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                        >
                          <ShieldCheck className="h-4 w-4" />
                          Verify OTP & Complete Delivery
                        </button>
                      </form>
                    </div>
                  </div>
                </div>
              ))
            )}
          </section>

          {/* Completed History */}
          {completedOrders.length > 0 && (
            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-900">
                Completed Deliveries ({completedOrders.length})
              </h2>
              <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
                {completedOrders.map((order) => (
                  <div key={order._id} className="flex items-center justify-between p-4 text-sm">
                    <div>
                      <p className="font-semibold text-slate-900">
                        {order.customerId?.name} ({order.address.landmark})
                      </p>
                      <p className="text-xs text-slate-500">
                        {new Date(order.updatedAt).toLocaleString()}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Delivered
                      </span>
                      <p className="text-xs font-bold text-slate-900">
                        ₹{order.totalAmount} {order.cashCollected ? '(Cash Collected)' : ''}
                      </p>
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
