import {
  CheckCircle2,
  ImagePlus,
  Package,
  Plus,
  RefreshCw,
  Store,
  Trash2,
  Truck,
  UserPlus,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import api, { getErrorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useSocket } from '../context/SocketContext.jsx';
import { playOrderChime } from '../utils/sound.js';

const CATEGORIES = ['Kirana', 'Dairy', 'Bakery', 'Medical', 'Vegetables', 'Other'];

const STATUS_BADGE = {
  placed: 'bg-amber-100 text-amber-800',
  accepted: 'bg-sky-100 text-sky-800',
  packed: 'bg-indigo-100 text-indigo-800',
  out_for_delivery: 'bg-purple-100 text-purple-800',
  delivered: 'bg-emerald-100 text-emerald-800',
  cancelled: 'bg-red-100 text-red-700',
};

export default function ShopkeeperDashboardPage() {
  const { user } = useAuth();
  const { socket } = useSocket();

  const [shop, setShop] = useState(null);
  const [products, setProducts] = useState([]);
  const [deliveryMen, setDeliveryMen] = useState([]);
  const [orders, setOrders] = useState([]);
  const [activeTab, setActiveTab] = useState('orders');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Onboarding shop creation form
  const [shopForm, setShopForm] = useState({
    name: '',
    category: 'Kirana',
    area: '',
    pincode: '',
    address: '',
    phone: user?.phone || '',
    deliveryFee: 0,
    minOrder: 0,
  });

  // Add product form
  const [productForm, setProductForm] = useState({
    name: '',
    price: '',
    unit: '',
    category: 'General',
    imageUrl: '',
  });
  const [uploadingImage, setUploadingImage] = useState(false);

  // Inline product editing state
  const [editingProductId, setEditingProductId] = useState(null);
  const [editForm, setEditForm] = useState({ name: '', price: '', unit: '', category: '' });

  // Add delivery rider form
  const [riderForm, setRiderForm] = useState({ name: '', phone: '', password: '' });

  // Selected rider per orderId
  const [selectedRiders, setSelectedRiders] = useState({});

  async function loadDashboard() {
    setLoading(true);
    setError('');
    try {
      const shopRes = await api.get('/shops/mine');
      setShop(shopRes.data.shop);
      setDeliveryMen(shopRes.data.deliveryMen || []);
      setProducts(shopRes.data.products || []);

      const ordRes = await api.get('/orders/shop');
      setOrders(ordRes.data.orders || []);
    } catch (err) {
      if (err?.response?.status === 404) {
        setShop(null);
      } else {
        setError(getErrorMessage(err, 'Could not load shop dashboard'));
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  useEffect(() => {
    if (!socket) return;

    function handleNewOrder(newOrder) {
      playOrderChime();
      flashNotice(`New order received from ${newOrder.customerId?.name || 'a customer'}!`);
      setOrders((prev) => {
        if (prev.some((o) => o._id === newOrder._id)) return prev;
        return [newOrder, ...prev];
      });
    }

    function handleUpdatedOrder(updated) {
      setOrders((prev) => prev.map((o) => (o._id === updated._id ? updated : o)));
    }

    socket.on('order:new', handleNewOrder);
    socket.on('order:updated', handleUpdatedOrder);
    return () => {
      socket.off('order:new', handleNewOrder);
      socket.off('order:updated', handleUpdatedOrder);
    };
  }, [socket]);

  function flashNotice(msg) {
    setNotice(msg);
    setTimeout(() => setNotice(''), 3500);
  }

  async function handleCreateShop(e) {
    e.preventDefault();
    setError('');
    try {
      await api.post('/shops', {
        ...shopForm,
        deliveryFee: Number(shopForm.deliveryFee) || 0,
        minOrder: Number(shopForm.minOrder) || 0,
      });
      socket?.emit('shop:join');
      await loadDashboard();
      flashNotice('Shop registered! Now add products and your delivery rider.');
    } catch (err) {
      setError(getErrorMessage(err, 'Could not create shop'));
    }
  }

  async function handleToggleOpen() {
    setError('');
    try {
      const res = await api.patch('/shops/mine/toggle-open');
      setShop(res.data.shop);
      flashNotice(res.data.shop.isOpen ? 'Shop is now OPEN' : 'Shop is now CLOSED');
    } catch (err) {
      setError(getErrorMessage(err, 'Could not update shop status'));
    }
  }

  async function handleImageUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    setError('');
    setUploadingImage(true);
    try {
      const formData = new FormData();
      formData.append('image', file);
      const res = await api.post('/uploads/product-image', formData);
      setProductForm((f) => ({ ...f, imageUrl: res.data.imageUrl }));
      flashNotice('Photo uploaded! Click Add Item to save.');
    } catch (err) {
      setError(getErrorMessage(err, 'Could not upload photo'));
    } finally {
      setUploadingImage(false);
    }
  }

  async function handleAddProduct(e) {
    e.preventDefault();
    setError('');
    try {
      const res = await api.post('/products', {
        ...productForm,
        price: Number(productForm.price),
      });
      setProducts((prev) => [...prev, res.data.product]);
      setProductForm({ name: '', price: '', unit: '', category: 'General', imageUrl: '' });
      flashNotice('Product added to catalog');
    } catch (err) {
      setError(getErrorMessage(err, 'Could not add product'));
    }
  }

  async function handleToggleStock(productId) {
    setError('');
    try {
      const res = await api.patch(`/products/${productId}/toggle-stock`);
      setProducts((prev) => prev.map((p) => (p._id === productId ? res.data.product : p)));
    } catch (err) {
      setError(getErrorMessage(err, 'Could not toggle stock'));
    }
  }

  function startEditProduct(product) {
    setEditingProductId(product._id);
    setEditForm({
      name: product.name,
      price: String(product.price),
      unit: product.unit,
      category: product.category || 'General',
    });
  }

  async function handleSaveEdit(productId) {
    setError('');
    try {
      const res = await api.patch(`/products/${productId}`, {
        ...editForm,
        price: Number(editForm.price),
      });
      setProducts((prev) => prev.map((p) => (p._id === productId ? res.data.product : p)));
      setEditingProductId(null);
      flashNotice('Product updated');
    } catch (err) {
      setError(getErrorMessage(err, 'Could not update product'));
    }
  }

  async function handleDeleteProduct(productId) {
    if (!window.confirm('Remove this product from your shop?')) return;
    setError('');
    try {
      await api.delete(`/products/${productId}`);
      setProducts((prev) => prev.filter((p) => p._id !== productId));
      flashNotice('Product deleted');
    } catch (err) {
      setError(getErrorMessage(err, 'Could not delete product'));
    }
  }

  async function handleAddRider(e) {
    e.preventDefault();
    setError('');
    try {
      const res = await api.post('/auth/delivery-men', riderForm);
      setDeliveryMen((prev) => [...prev, res.data.deliveryMan]);
      setRiderForm({ name: '', phone: '', password: '' });
      flashNotice('Delivery rider added! Share their phone and password so they can log in.');
    } catch (err) {
      setError(getErrorMessage(err, 'Could not add delivery rider'));
    }
  }

  async function handleOrderStatus(orderId, status) {
    setError('');
    try {
      await api.patch(`/orders/${orderId}/status`, { status });
      await loadDashboard();
    } catch (err) {
      setError(getErrorMessage(err, 'Could not update order status'));
    }
  }

  async function handleAssignRider(orderId) {
    const riderId = selectedRiders[orderId];
    if (!riderId) {
      setError('Select one of your delivery riders first');
      return;
    }
    setError('');
    try {
      await api.patch(`/orders/${orderId}/assign`, { deliveryManId: riderId });
      await loadDashboard();
      flashNotice('Rider assigned! Order is now Out for Delivery.');
    } catch (err) {
      setError(getErrorMessage(err, 'Could not assign delivery rider'));
    }
  }

  if (loading) {
    return <p className="py-12 text-center text-sm text-slate-500">Loading shop dashboard...</p>;
  }

  // First-time onboarding: shopkeeper hasn't created their shop yet
  if (!shop) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2 text-emerald-700">
          <Store className="h-6 w-6" />
          <h1 className="text-xl font-bold text-slate-900">Set Up Your Local Shop</h1>
        </div>
        <p className="mt-1 text-sm text-slate-500">
          Once created, nearby customers can search your pincode and order from you.
        </p>

        {error && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleCreateShop} className="mt-5 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Shop Name *</label>
              <input
                type="text"
                required
                placeholder="e.g. Sharma Kirana Store"
                value={shopForm.name}
                onChange={(e) => setShopForm((f) => ({ ...f, name: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Category *</label>
              <select
                value={shopForm.category}
                onChange={(e) => setShopForm((f) => ({ ...f, category: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Area / Town *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Shastri Nagar"
                value={shopForm.area}
                onChange={(e) => setShopForm((f) => ({ ...f, area: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                6-Digit Pincode *
              </label>
              <input
                type="text"
                required
                maxLength={6}
                placeholder="e.g. 302016"
                value={shopForm.pincode}
                onChange={(e) => setShopForm((f) => ({ ...f, pincode: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Full Shop Address *
            </label>
            <input
              type="text"
              required
              placeholder="Shop No. 12, Main Market Road"
              value={shopForm.address}
              onChange={(e) => setShopForm((f) => ({ ...f, address: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Shop Phone *</label>
              <input
                type="tel"
                required
                maxLength={10}
                value={shopForm.phone}
                onChange={(e) => setShopForm((f) => ({ ...f, phone: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Delivery Fee (₹)
              </label>
              <input
                type="number"
                min={0}
                value={shopForm.deliveryFee}
                onChange={(e) => setShopForm((f) => ({ ...f, deliveryFee: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Min Order (₹)</label>
              <input
                type="number"
                min={0}
                value={shopForm.minOrder}
                onChange={(e) => setShopForm((f) => ({ ...f, minOrder: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full rounded-xl bg-emerald-600 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            Create Shop & Open for Orders
          </button>
        </form>
      </div>
    );
  }

  const activeOrdersCount = orders.filter(
    (o) => !['delivered', 'cancelled'].includes(o.status)
  ).length;
  const totalCashCollected = orders
    .filter((o) => o.status === 'delivered' && o.cashCollected)
    .reduce((sum, o) => sum + o.totalAmount, 0);

  function getRiderCashHeld(riderId) {
    return orders
      .filter((o) => o.deliveryManId?._id === riderId && o.status === 'delivered' && o.cashCollected)
      .reduce((sum, o) => sum + o.totalAmount, 0);
  }

  return (
    <div className="space-y-6">
      {/* Shop Header & Open/Close Toggle */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded-lg bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                {shop.category}
              </span>
              <span className="text-xs text-slate-500">
                {shop.area}, {shop.pincode}
              </span>
            </div>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">{shop.name}</h1>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadDashboard}
              className="flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
            <button
              type="button"
              onClick={handleToggleOpen}
              className={`rounded-xl px-4 py-2 text-xs font-bold text-white transition ${
                shop.isOpen
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : 'bg-red-600 hover:bg-red-700'
              }`}
            >
              {shop.isOpen ? 'Shop OPEN (Click to Close)' : 'Shop CLOSED (Click to Open)'}
            </button>
          </div>
        </div>

        {/* Summary KPIs */}
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl bg-slate-50 p-3">
            <p className="text-xs text-slate-500">Active Orders</p>
            <p className="mt-1 text-xl font-bold text-slate-900">{activeOrdersCount}</p>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <p className="text-xs text-slate-500">Catalog Items</p>
            <p className="mt-1 text-xl font-bold text-slate-900">{products.length}</p>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <p className="text-xs text-slate-500">My Riders</p>
            <p className="mt-1 text-xl font-bold text-slate-900">{deliveryMen.length}</p>
          </div>
          <div className="rounded-xl bg-emerald-50 p-3">
            <p className="text-xs text-emerald-700">COD Cash Collected</p>
            <p className="mt-1 text-xl font-bold text-emerald-900">₹{totalCashCollected}</p>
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

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-200 pb-2">
        {[
          { id: 'orders', label: `Orders (${orders.length})`, icon: CheckCircle2 },
          { id: 'products', label: `Products (${products.length})`, icon: Package },
          { id: 'riders', label: `My Delivery Team (${deliveryMen.length})`, icon: Truck },
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                activeTab === tab.id
                  ? 'bg-emerald-600 text-white'
                  : 'bg-white text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Icon className="h-4 w-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: ORDERS */}
      {activeTab === 'orders' && (
        <section className="space-y-3">
          {orders.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
              No orders yet. Once customers order from your shop, they will appear here.
            </div>
          ) : (
            orders.map((order) => (
              <div
                key={order._id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-bold text-slate-900">
                      {order.customerId?.name || 'Customer'} •{' '}
                      <a href={`tel:${order.address.phone}`} className="text-emerald-700 underline">
                        {order.address.phone}
                      </a>
                    </p>
                    <p className="text-xs text-slate-500">
                      {order.address.street} ({order.address.landmark})
                    </p>
                    <p className="mt-0.5 text-xs text-slate-400">
                      {new Date(order.createdAt).toLocaleString()}
                    </p>
                  </div>

                  <div className="text-right">
                    <span
                      className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${
                        STATUS_BADGE[order.status] || 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {order.status.replaceAll('_', ' ')}
                    </span>
                    <p className="mt-1 text-base font-bold text-slate-900">
                      ₹{order.totalAmount} ({order.paymentMethod})
                    </p>
                  </div>
                </div>

                <ul className="mt-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
                  {order.items.map((item, idx) => (
                    <li key={idx}>
                      {item.qty}× {item.name} — ₹{item.price * item.qty}
                    </li>
                  ))}
                </ul>

                {/* Order Actions */}
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  {order.status === 'placed' && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleOrderStatus(order._id, 'accepted')}
                        className="rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        Accept Order
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOrderStatus(order._id, 'cancelled')}
                        className="rounded-xl border border-red-200 px-3.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
                      >
                        Reject / Cancel
                      </button>
                    </>
                  )}

                  {order.status === 'accepted' && (
                    <button
                      type="button"
                      onClick={() => handleOrderStatus(order._id, 'packed')}
                      className="rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                    >
                      Mark Packed
                    </button>
                  )}

                  {['accepted', 'packed'].includes(order.status) && (
                    <div className="flex flex-wrap items-center gap-2">
                      {deliveryMen.length === 0 ? (
                        <button
                          type="button"
                          onClick={() => setActiveTab('riders')}
                          className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800"
                        >
                          + Add a Delivery Rider first to dispatch
                        </button>
                      ) : (
                        <>
                          <select
                            value={selectedRiders[order._id] || ''}
                            onChange={(e) =>
                              setSelectedRiders((prev) => ({
                                ...prev,
                                [order._id]: e.target.value,
                              }))
                            }
                            className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs"
                          >
                            <option value="">Select your delivery rider...</option>
                            {deliveryMen.map((rider) => (
                              <option key={rider._id} value={rider._id}>
                                {rider.name} ({rider.isAvailable ? 'Available' : 'Offline'})
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => handleAssignRider(order._id)}
                            className="rounded-xl bg-purple-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-purple-700"
                          >
                            Assign & Dispatch
                          </button>
                        </>
                      )}
                    </div>
                  )}

                  {order.deliveryManId && (
                    <span className="text-xs text-slate-600">
                      Assigned Rider: <strong>{order.deliveryManId.name}</strong> (
                      {order.deliveryManId.phone})
                      {order.cashCollected ? ' • COD Cash Collected' : ''}
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </section>
      )}

      {/* TAB 2: PRODUCTS */}
      {activeTab === 'products' && (
        <section className="space-y-5">
          <form
            onSubmit={handleAddProduct}
            className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-12"
          >
            <input
              type="text"
              required
              placeholder="Item name (e.g. Aashirvaad Atta)"
              value={productForm.name}
              onChange={(e) => setProductForm((f) => ({ ...f, name: e.target.value }))}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm sm:col-span-4"
            />
            <input
              type="number"
              required
              min={0}
              placeholder="Price (₹)"
              value={productForm.price}
              onChange={(e) => setProductForm((f) => ({ ...f, price: e.target.value }))}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm sm:col-span-2"
            />
            <input
              type="text"
              required
              placeholder="Unit (e.g. 5 kg, 1 L)"
              value={productForm.unit}
              onChange={(e) => setProductForm((f) => ({ ...f, unit: e.target.value }))}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm sm:col-span-2"
            />
            <input
              type="text"
              placeholder="Category (e.g. Grains)"
              value={productForm.category}
              onChange={(e) => setProductForm((f) => ({ ...f, category: e.target.value }))}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm sm:col-span-2"
            />
            <button
              type="submit"
              disabled={uploadingImage}
              className="flex items-center justify-center gap-1 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 sm:col-span-2"
            >
              <Plus className="h-4 w-4" />
              Add Item
            </button>

            <div className="flex flex-wrap items-center gap-3 sm:col-span-12">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100">
                <ImagePlus className="h-4 w-4 text-emerald-700" />
                <span>{uploadingImage ? 'Uploading...' : 'Upload Photo (Optional)'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="hidden"
                />
              </label>
              <input
                type="text"
                placeholder="Or paste image URL (optional)"
                value={productForm.imageUrl}
                onChange={(e) => setProductForm((f) => ({ ...f, imageUrl: e.target.value }))}
                className="flex-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs"
              />
              {productForm.imageUrl && (
                <img
                  src={productForm.imageUrl}
                  alt="Preview"
                  className="h-9 w-9 rounded-lg border border-slate-200 object-cover"
                />
              )}
            </div>
          </form>

          {products.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
              No products yet. Add your first item above!
            </div>
          ) : (
            <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
              {products.map((product) => (
                <div key={product._id} className="p-4">
                  {editingProductId === product._id ? (
                    <div className="grid gap-2 sm:grid-cols-12">
                      <input
                        type="text"
                        value={editForm.name}
                        onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))}
                        className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm sm:col-span-4"
                      />
                      <input
                        type="number"
                        value={editForm.price}
                        onChange={(e) => setEditForm((f) => ({ ...f, price: e.target.value }))}
                        className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm sm:col-span-2"
                      />
                      <input
                        type="text"
                        value={editForm.unit}
                        onChange={(e) => setEditForm((f) => ({ ...f, unit: e.target.value }))}
                        className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm sm:col-span-2"
                      />
                      <input
                        type="text"
                        value={editForm.category}
                        onChange={(e) => setEditForm((f) => ({ ...f, category: e.target.value }))}
                        className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm sm:col-span-2"
                      />
                      <div className="flex gap-1 sm:col-span-2">
                        <button
                          type="button"
                          onClick={() => handleSaveEdit(product._id)}
                          className="flex-1 rounded-lg bg-emerald-600 px-2 py-1.5 text-xs font-semibold text-white"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingProductId(null)}
                          className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs text-slate-600"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        {product.imageUrl && (
                          <img
                            src={product.imageUrl}
                            alt={product.name}
                            className="h-12 w-12 rounded-xl border border-slate-200 object-cover"
                          />
                        )}
                        <div>
                          <p className="font-semibold text-slate-900">
                            {product.name}{' '}
                            <span className="text-xs font-normal text-slate-500">
                              ({product.unit})
                            </span>
                          </p>
                          <p className="text-xs text-slate-500">
                            {product.category || 'General'} • <strong>₹{product.price}</strong>
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleToggleStock(product._id)}
                          className={`rounded-full px-3 py-1 text-xs font-semibold ${
                            product.inStock
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-red-100 text-red-700'
                          }`}
                        >
                          {product.inStock ? 'In Stock' : 'Out of Stock'}
                        </button>
                        <button
                          type="button"
                          onClick={() => startEditProduct(product)}
                          className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-50"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteProduct(product._id)}
                          className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"
                          title="Delete product"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 3: MY DELIVERY TEAM */}
      {activeTab === 'riders' && (
        <section className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleAddRider}
            className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5"
          >
            <div className="flex items-center gap-2 text-emerald-700">
              <UserPlus className="h-5 w-5" />
              <h2 className="text-base font-bold text-slate-900">Add Your Own Delivery Man</h2>
            </div>
            <p className="text-xs text-slate-500">
              Create a login for your shop&apos;s delivery rider so they only receive orders from
              your shop.
            </p>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Rider Name *</label>
              <input
                type="text"
                required
                placeholder="e.g. Suresh Kumar"
                value={riderForm.name}
                onChange={(e) => setRiderForm((f) => ({ ...f, name: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                10-Digit Phone *
              </label>
              <input
                type="tel"
                required
                maxLength={10}
                placeholder="Rider mobile number"
                value={riderForm.phone}
                onChange={(e) => setRiderForm((f) => ({ ...f, phone: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Initial Password *
              </label>
              <input
                type="password"
                required
                minLength={6}
                placeholder="At least 6 characters"
                value={riderForm.password}
                onChange={(e) => setRiderForm((f) => ({ ...f, password: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <button
              type="submit"
              className="w-full rounded-xl bg-emerald-600 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              Create Delivery Account
            </button>
          </form>

          <div className="space-y-3 lg:col-span-7">
            <h2 className="text-base font-bold text-slate-900">Your Delivery Fleet</h2>
            {deliveryMen.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
                No delivery riders added yet.
              </div>
            ) : (
              deliveryMen.map((rider) => (
                <div
                  key={rider._id}
                  className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                >
                  <div>
                    <p className="font-bold text-slate-900">{rider.name}</p>
                    <p className="text-xs text-slate-500">
                      Phone:{' '}
                      <a href={`tel:${rider.phone}`} className="text-emerald-700 underline">
                        {rider.phone}
                      </a>
                    </p>
                  </div>

                  <div className="text-right">
                    <span
                      className={`inline-block rounded-full px-3 py-0.5 text-xs font-semibold ${
                        rider.isAvailable
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {rider.isAvailable ? 'Available' : 'Offline'}
                    </span>
                    <p className="mt-1 text-xs font-semibold text-slate-700">
                      COD Collected: ₹{getRiderCashHeld(rider._id)}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      )}
    </div>
  );
}
