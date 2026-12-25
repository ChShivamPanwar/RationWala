import {
  AlertTriangle,
  ArrowUpRight,
  Bell,
  Camera,
  CheckCircle2,
  KeyRound,
  LogOut,
  Mail,
  MapPin,
  Moon,
  Navigation,
  Package,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sun,
  Trash2,
  User,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { getErrorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useLocation } from '../context/LocationContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { compressImageFile } from '../utils/image.js';
import { isSoundEnabled, playOrderChime, setSoundEnabled } from '../utils/sound.js';

const INPUT_CLASS =
  'w-full rounded-xl border border-white/10 bg-[#1A1A1F] px-3.5 py-2.5 text-sm text-[#F5F2EB] placeholder:text-stone-500 focus:border-[#D4AF37] focus:outline-none';

const STATUS_STYLES = {
  placed: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
  accepted: 'border-sky-500/30 bg-sky-500/10 text-sky-300',
  packed: 'border-indigo-500/30 bg-indigo-500/10 text-indigo-300',
  out_for_delivery: 'border-purple-500/30 bg-purple-500/10 text-purple-300',
  delivered: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400',
  cancelled: 'border-red-500/30 bg-red-500/10 text-red-400',
};

const STATUS_LABELS = {
  placed: 'Placed',
  accepted: 'Accepted',
  packed: 'Packed',
  out_for_delivery: 'Out for Delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

const ROLE_LABELS = {
  customer: 'Customer',
  shopkeeper: 'Shopkeeper',
  delivery: 'Delivery Rider',
};

export function getUserInitials(name) {
  if (!name) return 'RW';
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default function AccountDrawer() {
  const {
    user,
    accountDrawerOpen,
    accountDrawerTab,
    setAccountDrawerTab,
    closeAccountDrawer,
    updateProfile,
    requestMyPasswordOtp,
    changePassword,
    deleteAccount,
    logout,
  } = useAuth();
  const { clearCart } = useCart();
  const { coords, status: gpsStatus, refreshLocation } = useLocation();
  const { isLight, toggleTheme } = useTheme();
  const navigate = useNavigate();

  // Orders tab state
  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState('');
  const [deletingOrderId, setDeletingOrderId] = useState(null);
  const [orderFilter, setOrderFilter] = useState('all');

  // Profile form state
  const [profileForm, setProfileForm] = useState({
    name: '',
    phone: '',
    email: '',
    avatarUrl: '',
    street: '',
    landmark: '',
    area: '',
    pincode: '',
  });
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMsg, setProfileMsg] = useState('');
  const [profileError, setProfileError] = useState('');

  // Settings tab state
  const [soundOn, setSoundOn] = useState(() => isSoundEnabled());
  const [passwordForm, setPasswordForm] = useState({ otp: '', newPassword: '' });
  const [resetOtpSent, setResetOtpSent] = useState(false);
  const [sendingResetOtp, setSendingResetOtp] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState('');
  const [passwordError, setPasswordError] = useState('');

  // Delete account state
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    if (!user) return;
    setAvatarFailed(false);
    setProfileForm({
      name: user.name || '',
      phone: user.phone || '',
      email: user.email || '',
      avatarUrl: user.avatarUrl || '',
      street: user.address?.street || '',
      landmark: user.address?.landmark || '',
      area: user.address?.area || '',
      pincode: user.address?.pincode || '',
    });
  }, [user, accountDrawerOpen]);

  useEffect(() => {
    if (!accountDrawerOpen || !user) return;
    if (accountDrawerTab === 'orders') {
      loadOrders();
    }
  }, [accountDrawerOpen, accountDrawerTab, user?.role]);

  useEffect(() => {
    if (!accountDrawerOpen) return;
    function onKeyDown(e) {
      if (e.key === 'Escape') closeAccountDrawer();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [accountDrawerOpen]);

  if (!accountDrawerOpen || !user) return null;

  async function loadOrders() {
    setOrdersLoading(true);
    setOrdersError('');
    try {
      const endpoint =
        user.role === 'shopkeeper'
          ? '/orders/shop'
          : user.role === 'delivery'
            ? '/orders/delivery'
            : '/orders/my';
      const res = await api.get(endpoint);
      setOrders(res.data.orders || []);
    } catch (err) {
      if (err?.response?.status === 404 && user.role === 'shopkeeper') {
        setOrders([]);
        setOrdersError('Create your shop profile first to see incoming and past shop orders.');
      } else {
        setOrdersError(getErrorMessage(err, 'Could not load orders'));
      }
    } finally {
      setOrdersLoading(false);
    }
  }

  async function handleDeletePastOrder(orderId) {
    if (!window.confirm('Delete this past order from your history?')) return;
    setDeletingOrderId(orderId);
    setOrdersError('');
    try {
      await api.delete(`/orders/${orderId}`);
      setOrders((prev) => prev.filter((o) => o._id !== orderId));
    } catch (err) {
      setOrdersError(getErrorMessage(err, 'Could not delete past order'));
    } finally {
      setDeletingOrderId(null);
    }
  }

  async function handleAvatarUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type?.startsWith('image/')) {
      setProfileError('Upload a valid JPG, PNG, WebP, HEIC, or GIF image (max 10 MB).');
      e.target.value = '';
      return;
    }
    setUploadingAvatar(true);
    setProfileError('');
    setProfileMsg('');
    try {
      const optimized = await compressImageFile(file);
      const fd = new FormData();
      fd.append('image', optimized);
      const res = await api.post('/uploads/avatar', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const newUrl = res.data.avatarUrl;
      setAvatarFailed(false);
      setProfileForm((f) => ({ ...f, avatarUrl: newUrl }));
      await updateProfile({ avatarUrl: newUrl });
      setProfileMsg('Profile picture updated!');
    } catch (err) {
      setProfileError(getErrorMessage(err, 'Could not upload profile picture'));
    } finally {
      setUploadingAvatar(false);
      e.target.value = '';
    }
  }

  async function handleRemoveAvatar() {
    setProfileError('');
    setProfileMsg('');
    try {
      setProfileForm((f) => ({ ...f, avatarUrl: '' }));
      await updateProfile({ avatarUrl: '' });
      setProfileMsg('Profile picture removed.');
    } catch (err) {
      setProfileError(getErrorMessage(err, 'Could not remove profile picture'));
    }
  }

  async function handleSaveProfile(e) {
    e.preventDefault();
    setProfileMsg('');
    setProfileError('');
    if (!profileForm.name.trim()) {
      setProfileError('Name cannot be empty.');
      return;
    }
    if (!/^[0-9]{10}$/.test(String(profileForm.phone).trim())) {
      setProfileError('Phone number must be 10 digits (e.g. 9876543210).');
      return;
    }
    const cleanEmail = String(profileForm.email || '').trim();
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setProfileError('Enter a valid email address (e.g. you@gmail.com).');
      return;
    }
    const cleanPin = String(profileForm.pincode || '').trim();
    if (cleanPin && !/^[0-9]{6}$/.test(cleanPin)) {
      setProfileError('Pincode must be 6 digits (e.g. 201002).');
      return;
    }
    setProfileSaving(true);
    try {
      await updateProfile({
        name: profileForm.name,
        phone: profileForm.phone,
        email: profileForm.email,
        avatarUrl: profileForm.avatarUrl,
        address: {
          street: profileForm.street,
          landmark: profileForm.landmark,
          area: profileForm.area,
          pincode: profileForm.pincode,
        },
      });
      setProfileMsg('Profile saved! Your updates are active across RationWala.');
    } catch (err) {
      setProfileError(getErrorMessage(err, 'Could not save profile'));
    } finally {
      setProfileSaving(false);
    }
  }

  async function handleSendMyResetOtp() {
    setSendingResetOtp(true);
    setPasswordMsg('');
    setPasswordError('');
    try {
      const data = await requestMyPasswordOtp();
      setResetOtpSent(true);
      setPasswordMsg(`${data.message}. Check your inbox and enter the 6-digit OTP first.`);
    } catch (err) {
      setPasswordError(getErrorMessage(err, 'Could not send reset OTP'));
    } finally {
      setSendingResetOtp(false);
    }
  }

  async function handlePasswordUpdate(e) {
    e.preventDefault();
    setPasswordMsg('');
    setPasswordError('');
    if (!/^[0-9]{6}$/.test(passwordForm.otp.trim())) {
      setPasswordError('Enter the 6-digit numeric Email OTP first.');
      return;
    }
    if (passwordForm.newPassword.length < 6) {
      setPasswordError('New password must be at least 6 characters.');
      return;
    }
    setPasswordSaving(true);
    try {
      const data = await changePassword(passwordForm.otp, passwordForm.newPassword);
      setPasswordForm({ otp: '', newPassword: '' });
      setResetOtpSent(false);
      setPasswordMsg(data.message || 'Password reset successfully via Email OTP.');
    } catch (err) {
      setPasswordError(getErrorMessage(err, 'Could not reset password'));
    } finally {
      setPasswordSaving(false);
    }
  }

  function handleToggleSound() {
    const next = !soundOn;
    setSoundOn(next);
    setSoundEnabled(next);
    if (next) {
      playOrderChime(true);
    }
  }

  async function handleDeleteAccount(e) {
    e.preventDefault();
    setDeleteError('');
    if (deleteConfirmText.trim().toUpperCase() !== 'DELETE') {
      setDeleteError('Type DELETE in the confirmation box to delete your account.');
      return;
    }

    setDeleting(true);
    try {
      await deleteAccount('DELETE');
      clearCart();
      setDeleteConfirmText('');
      navigate('/login');
    } catch (err) {
      setDeleteError(getErrorMessage(err, 'Could not delete account'));
    } finally {
      setDeleting(false);
    }
  }

  function handleGoToOrdersPage() {
    closeAccountDrawer();
    if (user.role === 'shopkeeper') navigate('/shopkeeper');
    else if (user.role === 'delivery') navigate('/delivery');
    else navigate('/orders');
  }

  function handleSignOut() {
    logout();
    navigate('/login');
  }

  const filteredOrders = orders.filter((o) => {
    if (orderFilter === 'active') return o.status !== 'delivered' && o.status !== 'cancelled';
    if (orderFilter === 'past') return o.status === 'delivered' || o.status === 'cancelled';
    return true;
  });

  const initials = getUserInitials(user.name);

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-label="Account Panel">
      {/* Backdrop */}
      <div
        onClick={closeAccountDrawer}
        className="fixed inset-0 bg-black/75 backdrop-blur-sm transition-opacity"
      />

      {/* Side Panel */}
      <aside className="animate-slide-in relative z-10 flex h-full w-full max-w-md flex-col border-l border-white/10 bg-[#111114] text-[#F5F2EB] shadow-2xl">
        {/* Profile Header */}
        <div className="border-b border-white/10 bg-[#141418] px-5 py-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#D4AF37]/60 bg-gradient-to-br from-[#D4AF37]/25 to-[#D4AF37]/5 font-serif text-base font-bold text-[#D4AF37]">
                {user.avatarUrl && !avatarFailed ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.name}
                    onError={() => setAvatarFailed(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  initials
                )}
                {!user.email && (
                  <span
                    title="No email linked"
                    className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full border-2 border-[#141418] bg-amber-400"
                  />
                )}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="truncate font-serif text-lg font-semibold text-[#F5F2EB]">
                    {user.name}
                  </h2>
                  <span className="rounded-full border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#D4AF37]">
                    {ROLE_LABELS[user.role] || user.role}
                  </span>
                </div>
                <p className="mt-0.5 truncate text-xs text-stone-400">
                  +91 {user.phone} {user.email ? `• ${user.email}` : ''}
                </p>
                {!user.email && (
                  <button
                    type="button"
                    onClick={() => setAccountDrawerTab('profile')}
                    className="mt-1 inline-flex items-center gap-1 rounded-full border border-amber-500/35 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-300 transition hover:bg-amber-500/20"
                  >
                    <Mail className="h-3 w-3" />
                    Link email for OTP login
                  </button>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={closeAccountDrawer}
              aria-label="Close account panel"
              className="rounded-full border border-white/10 p-2 text-stone-400 transition hover:border-white/25 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* 3 Section Tabs */}
          <div className="mt-4 grid grid-cols-3 gap-1.5 rounded-full border border-white/10 bg-[#0A0A0B] p-1 text-xs">
            <button
              type="button"
              onClick={() => setAccountDrawerTab('orders')}
              className={`flex items-center justify-center gap-1.5 rounded-full py-2 font-semibold transition ${
                accountDrawerTab === 'orders'
                  ? 'bg-[#D4AF37] text-black'
                  : 'text-stone-400 hover:text-white'
              }`}
            >
              <Package className="h-3.5 w-3.5" />
              <span>Orders</span>
            </button>
            <button
              type="button"
              onClick={() => setAccountDrawerTab('profile')}
              className={`relative flex items-center justify-center gap-1.5 rounded-full py-2 font-semibold transition ${
                accountDrawerTab === 'profile'
                  ? 'bg-[#D4AF37] text-black'
                  : 'text-stone-400 hover:text-white'
              }`}
            >
              <User className="h-3.5 w-3.5" />
              <span>Profile</span>
              {!user.email && accountDrawerTab !== 'profile' && (
                <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setAccountDrawerTab('settings')}
              className={`flex items-center justify-center gap-1.5 rounded-full py-2 font-semibold transition ${
                accountDrawerTab === 'settings'
                  ? 'bg-[#D4AF37] text-black'
                  : 'text-stone-400 hover:text-white'
              }`}
            >
              <Settings className="h-3.5 w-3.5" />
              <span>Settings</span>
            </button>
          </div>
        </div>

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto px-5 py-5">
          {/* TAB 1: PAST & RECENT ORDERS */}
          {accountDrawerTab === 'orders' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex gap-1.5 text-[11px]">
                  {[
                    { id: 'all', label: `All (${orders.length})` },
                    {
                      id: 'active',
                      label: `Active (${
                        orders.filter((o) => o.status !== 'delivered' && o.status !== 'cancelled')
                          .length
                      })`,
                    },
                    {
                      id: 'past',
                      label: `Past (${
                        orders.filter((o) => o.status === 'delivered' || o.status === 'cancelled')
                          .length
                      })`,
                    },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setOrderFilter(f.id)}
                      className={`rounded-full border px-2.5 py-1 font-medium transition ${
                        orderFilter === f.id
                          ? 'border-[#D4AF37]/50 bg-[#D4AF37]/15 text-[#D4AF37]'
                          : 'border-white/10 text-stone-400 hover:text-white'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={loadOrders}
                  className="inline-flex items-center gap-1 rounded-full border border-white/10 px-2.5 py-1 text-[11px] text-stone-300 hover:border-[#D4AF37]/40 hover:text-[#D4AF37]"
                >
                  <RefreshCw className="h-3 w-3" />
                  Refresh
                </button>
              </div>

              {ordersError && (
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
                  {ordersError}
                </div>
              )}

              {ordersLoading ? (
                <p className="py-10 text-center text-xs text-stone-400">Loading your orders...</p>
              ) : filteredOrders.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-white/15 bg-[#16161B] p-8 text-center">
                  <Package className="mx-auto h-8 w-8 text-[#D4AF37]/70" />
                  <p className="mt-3 font-serif text-base text-[#F5F2EB]">
                    No {orderFilter === 'past' ? 'past' : orderFilter === 'active' ? 'active' : ''}{' '}
                    orders yet
                  </p>
                  <p className="mt-1 text-xs text-stone-400">
                    Your RationWala order history will appear right here.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredOrders.map((order) => (
                    <div
                      key={order._id}
                      className="rounded-2xl border border-white/10 bg-[#17171C] p-4 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate font-serif text-base font-semibold text-[#F5F2EB]">
                            {user.role === 'customer'
                              ? order.shopId?.name || 'Local Shop'
                              : order.customerId?.name || 'Customer'}
                          </p>
                          <p className="text-[11px] text-stone-400">
                            {new Date(order.createdAt).toLocaleString()} • #{order._id.slice(-5)}
                          </p>
                        </div>

                        <span
                          className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                            STATUS_STYLES[order.status] || 'border-white/10 text-stone-300'
                          }`}
                        >
                          {STATUS_LABELS[order.status] || order.status}
                        </span>
                      </div>

                      <ul className="space-y-0.5 border-t border-white/5 pt-2 text-xs text-stone-300">
                        {order.items.map((item, idx) => (
                          <li key={idx} className="flex justify-between gap-2">
                            <span className="truncate">
                              {item.qty}× {item.name}
                            </span>
                            <span className="shrink-0 text-stone-400">
                              ₹{item.price * item.qty}
                            </span>
                          </li>
                        ))}
                      </ul>

                      <div className="flex items-center justify-between border-t border-white/10 pt-2 text-xs">
                        {user.role === 'customer' &&
                        order.status !== 'delivered' &&
                        order.status !== 'cancelled' ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-[#D4AF37]">
                            <ShieldCheck className="h-3.5 w-3.5" />
                            OTP: {order.deliveryOtp}
                          </span>
                        ) : (
                          <span className="text-stone-400">{order.paymentMethod || 'COD'}</span>
                        )}
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-[#D4AF37]">₹{order.totalAmount}</span>
                          {['delivered', 'cancelled'].includes(order.status) && (
                            <button
                              type="button"
                              disabled={deletingOrderId === order._id}
                              onClick={() => handleDeletePastOrder(order._id)}
                              title="Delete past order"
                              className="inline-flex items-center gap-1 rounded-full border border-red-500/30 bg-red-500/10 px-2 py-0.5 text-[10px] font-semibold text-red-300 transition hover:bg-red-500 hover:text-white disabled:opacity-50"
                            >
                              <Trash2 className="h-3 w-3" />
                              {deletingOrderId === order._id ? '...' : 'Delete'}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={handleGoToOrdersPage}
                className="flex w-full items-center justify-center gap-2 rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/10 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#D4AF37] transition hover:bg-[#D4AF37] hover:text-black"
              >
                <span>
                  Open Full{' '}
                  {user.role === 'shopkeeper'
                    ? 'Atelier Dashboard'
                    : user.role === 'delivery'
                      ? 'Deliveries Panel'
                      : 'Orders Page'}
                </span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* TAB 2: PROFILE SETTINGS */}
          {accountDrawerTab === 'profile' && (
            <form noValidate onSubmit={handleSaveProfile} className="space-y-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#D4AF37]">
                Personal Details &amp; Photo
              </p>

              {/* Profile Picture Upload Card */}
              <div className="flex items-center gap-4 rounded-2xl border border-white/10 bg-[#17171C] p-3.5">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#D4AF37]/50 bg-[#D4AF37]/10 font-serif text-lg font-bold text-[#D4AF37]">
                  {profileForm.avatarUrl && !avatarFailed ? (
                    <img
                      src={profileForm.avatarUrl}
                      alt={user.name}
                      onError={() => setAvatarFailed(true)}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    initials
                  )}
                </div>
                <div className="min-w-0 flex-1 space-y-2">
                  <p className="text-xs font-semibold text-[#F5F2EB]">Profile Picture</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/15 px-3 py-1.5 text-[11px] font-semibold text-[#D4AF37] transition hover:bg-[#D4AF37] hover:text-black">
                      <Camera className="h-3.5 w-3.5" />
                      <span>{uploadingAvatar ? 'Uploading...' : 'Upload Photo'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        disabled={uploadingAvatar}
                        onChange={handleAvatarUpload}
                        className="hidden"
                      />
                    </label>
                    {profileForm.avatarUrl && (
                      <button
                        type="button"
                        onClick={handleRemoveAvatar}
                        className="rounded-full border border-white/15 px-2.5 py-1.5 text-[11px] text-stone-400 hover:border-red-500/40 hover:text-red-300"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Connected Live GPS Location */}
              <div className="flex items-center justify-between gap-2 rounded-2xl border border-white/10 bg-[#17171C] px-3.5 py-3">
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-[#F5F2EB]">
                    <Navigation className="h-3.5 w-3.5 text-[#D4AF37]" />
                    Live GPS Location
                  </p>
                  <p className="mt-0.5 truncate text-[11px] text-stone-400">
                    {coords
                      ? `${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)} (Connected)`
                      : gpsStatus === 'locating'
                        ? 'Detecting location...'
                        : 'Not detected yet'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => refreshLocation(user.role === 'shopkeeper')}
                  className="shrink-0 rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-3 py-1.5 text-[11px] font-semibold text-[#D4AF37] hover:bg-[#D4AF37] hover:text-black"
                >
                  Sync GPS
                </button>
              </div>

              {profileError && (
                <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
                  {profileError}
                </div>
              )}
              {profileMsg && (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{profileMsg}</span>
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium text-stone-300">Full Name</label>
                <input
                  type="text"
                  required
                  value={profileForm.name}
                  onChange={(e) => setProfileForm((f) => ({ ...f, name: e.target.value }))}
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-stone-300">
                  Mobile Number (10 digits)
                </label>
                <input
                  type="tel"
                  required
                  maxLength={10}
                  value={profileForm.phone}
                  onChange={(e) => setProfileForm((f) => ({ ...f, phone: e.target.value }))}
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label className="mb-1 flex items-center justify-between text-xs font-medium text-stone-300">
                  <span>Email Address (for Email OTP)</span>
                  {!user.email && (
                    <span className="text-[10px] font-semibold uppercase text-amber-300">
                      Not linked yet
                    </span>
                  )}
                </label>
                <input
                  type="email"
                  placeholder="you@gmail.com"
                  value={profileForm.email}
                  onChange={(e) => setProfileForm((f) => ({ ...f, email: e.target.value }))}
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-3 border-t border-white/10 pt-3">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#D4AF37]">
                  <MapPin className="h-3.5 w-3.5" />
                  Default Delivery Address
                </p>
                <div>
                  <label className="mb-1 block text-[11px] text-stone-400">
                    House / Street / Flat
                  </label>
                  <input
                    type="text"
                    placeholder="House 14, Main Bazar Road"
                    value={profileForm.street}
                    onChange={(e) => setProfileForm((f) => ({ ...f, street: e.target.value }))}
                    className={INPUT_CLASS}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="mb-1 block text-[11px] text-stone-400">Landmark</label>
                    <input
                      type="text"
                      placeholder="Near Temple"
                      value={profileForm.landmark}
                      onChange={(e) => setProfileForm((f) => ({ ...f, landmark: e.target.value }))}
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-stone-400">Area / Mohalla</label>
                    <input
                      type="text"
                      placeholder="Shastri Nagar"
                      value={profileForm.area}
                      onChange={(e) => setProfileForm((f) => ({ ...f, area: e.target.value }))}
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-stone-400">
                    Pincode (6 digits)
                  </label>
                  <input
                    type="text"
                    maxLength={6}
                    placeholder="250001"
                    value={profileForm.pincode}
                    onChange={(e) => setProfileForm((f) => ({ ...f, pincode: e.target.value }))}
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={profileSaving}
                className="w-full rounded-full bg-[#D4AF37] py-3 text-xs font-bold uppercase tracking-wider text-black transition hover:bg-[#E5C158] disabled:opacity-60"
              >
                {profileSaving ? 'Saving Profile...' : 'Save Profile Changes'}
              </button>
            </form>
          )}

          {/* TAB 3: APP SETTINGS, PASSWORD & DELETE ACCOUNT */}
          {accountDrawerTab === 'settings' && (
            <div className="space-y-5">
              {/* Theme Switcher */}
              <div className="rounded-2xl border border-white/10 bg-[#17171C] p-4 space-y-3">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#D4AF37]">
                  {isLight ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                  Appearance Theme
                </p>
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-[#F5F2EB]">
                      {isLight ? 'Fresh Express (Light)' : 'Editorial Gold (Dark)'}
                    </p>
                    <p className="text-xs text-stone-400">
                      {isLight
                        ? 'Blinkit/Zomato style Harvest Green & Saffron.'
                        : 'Dark obsidian luxury with champagne gold.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={toggleTheme}
                    className="flex shrink-0 items-center gap-1.5 rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-3 py-1.5 text-xs font-semibold text-[#D4AF37] transition hover:bg-[#D4AF37] hover:text-black"
                  >
                    {isLight ? (
                      <>
                        <Moon className="h-3.5 w-3.5" />
                        Dark
                      </>
                    ) : (
                      <>
                        <Sun className="h-3.5 w-3.5" />
                        Light
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* App Preferences */}
              <div className="rounded-2xl border border-white/10 bg-[#17171C] p-4 space-y-3">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#D4AF37]">
                  <Bell className="h-3.5 w-3.5" />
                  Notifications
                </p>
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-[#F5F2EB]">Order Alert Sound</p>
                    <p className="text-xs text-stone-400">
                      Play chime when new orders or deliveries arrive.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleToggleSound}
                    aria-label="Toggle order sound alerts"
                    className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                      soundOn
                        ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                        : 'border-white/15 bg-white/5 text-stone-400'
                    }`}
                  >
                    {soundOn ? (
                      <>
                        <Volume2 className="h-3.5 w-3.5" />
                        On
                      </>
                    ) : (
                      <>
                        <VolumeX className="h-3.5 w-3.5" />
                        Muted
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Reset Password (OTP Required) */}
              <div className="rounded-2xl border border-white/10 bg-[#17171C] p-4 space-y-3">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#D4AF37]">
                  <KeyRound className="h-3.5 w-3.5" />
                  Reset Password (Email OTP Required)
                </p>

                {passwordError && (
                  <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                    {passwordError}
                  </p>
                )}
                {passwordMsg && (
                  <p className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
                    {passwordMsg}
                  </p>
                )}

                {!user.email ? (
                  <div className="space-y-2.5 text-xs text-stone-400">
                    <p>Link your email in Profile to reset your password.</p>
                    <button
                      type="button"
                      onClick={() => setAccountDrawerTab('profile')}
                      className="w-full rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/10 py-2 text-xs font-semibold uppercase tracking-wider text-[#D4AF37] transition hover:bg-[#D4AF37] hover:text-black"
                    >
                      Go to Profile
                    </button>
                  </div>
                ) : !resetOtpSent ? (
                  <div className="space-y-2.5">
                    <p className="text-xs text-stone-400">
                      OTP target: <strong className="text-[#F5F2EB]">{user.email}</strong>
                    </p>
                    <button
                      type="button"
                      disabled={sendingResetOtp}
                      onClick={handleSendMyResetOtp}
                      className="w-full rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/10 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#D4AF37] transition hover:bg-[#D4AF37] hover:text-black disabled:opacity-60"
                    >
                      {sendingResetOtp ? 'Sending OTP...' : 'Send Reset OTP to Email'}
                    </button>
                  </div>
                ) : (
                  <form noValidate onSubmit={handlePasswordUpdate} className="space-y-3">
                    <div>
                      <label className="mb-1 block text-[11px] text-stone-400">
                        Step 1: Enter 6-Digit Email OTP first
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={6}
                        placeholder="6-digit OTP"
                        value={passwordForm.otp}
                        onChange={(e) =>
                          setPasswordForm((f) => ({ ...f, otp: e.target.value.replace(/\D/g, '') }))
                        }
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-stone-400">
                        Step 2: New Password (unlocked after entering 6-digit OTP)
                      </label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        disabled={passwordForm.otp.trim().length !== 6}
                        placeholder={
                          passwordForm.otp.trim().length === 6
                            ? 'Enter new password (min 6 chars)'
                            : 'Fill 6-digit OTP above first'
                        }
                        value={passwordForm.newPassword}
                        onChange={(e) =>
                          setPasswordForm((f) => ({ ...f, newPassword: e.target.value }))
                        }
                        className={`${INPUT_CLASS} disabled:cursor-not-allowed disabled:opacity-50`}
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={passwordSaving || passwordForm.otp.trim().length !== 6}
                      className="w-full rounded-full bg-[#D4AF37] py-2.5 text-xs font-bold uppercase tracking-wider text-black transition hover:bg-[#E5C158] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {passwordSaving ? 'Resetting...' : 'Verify OTP & Reset Password'}
                    </button>
                    <div className="flex justify-between text-[11px] text-stone-400">
                      <button
                        type="button"
                        onClick={() => {
                          setResetOtpSent(false);
                          setPasswordForm({ otp: '', newPassword: '' });
                          setPasswordMsg('');
                        }}
                        className="hover:text-white"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={sendingResetOtp}
                        onClick={handleSendMyResetOtp}
                        className="text-[#D4AF37] hover:underline"
                      >
                        {sendingResetOtp ? 'Resending...' : 'Resend OTP'}
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {/* Sign Out */}
              <button
                type="button"
                onClick={handleSignOut}
                className="flex w-full items-center justify-center gap-2 rounded-full border border-white/15 bg-[#17171C] py-2.5 text-xs font-semibold uppercase tracking-wider text-stone-200 transition hover:border-white/30 hover:text-white"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>

              {/* Danger Zone: Delete Account */}
              <form
                onSubmit={handleDeleteAccount}
                className="rounded-2xl border border-red-500/30 bg-red-500/5 p-4 space-y-3"
              >
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-red-400">
                      Danger Zone — Delete Account
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-stone-400">
                      {user.role === 'shopkeeper'
                        ? 'This permanently removes your account, your shop listing, menu items, and shop rider logins.'
                        : 'This permanently deletes your RationWala account and cancels any active pending orders.'}
                    </p>
                  </div>
                </div>

                {deleteError && (
                  <p className="rounded-lg border border-red-500/30 bg-red-500/15 px-3 py-2 text-xs text-red-300">
                    {deleteError}
                  </p>
                )}

                <div>
                  <label className="mb-1 block text-[11px] text-stone-400">
                    Type <strong className="text-red-300">DELETE</strong> to confirm
                  </label>
                  <input
                    type="text"
                    placeholder="DELETE"
                    value={deleteConfirmText}
                    onChange={(e) => setDeleteConfirmText(e.target.value)}
                    className="w-full rounded-xl border border-red-500/30 bg-[#141417] px-3.5 py-2 text-sm text-[#F5F2EB] placeholder:text-stone-600 focus:border-red-400 focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={deleting || deleteConfirmText.trim().toUpperCase() !== 'DELETE'}
                  className="flex w-full items-center justify-center gap-2 rounded-full border border-red-500/50 bg-red-500/20 py-2.5 text-xs font-bold uppercase tracking-wider text-red-200 transition hover:bg-red-500 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {deleting ? 'Deleting Account...' : 'Permanently Delete Account'}
                </button>
              </form>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
