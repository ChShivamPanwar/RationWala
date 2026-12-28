import {
  CheckCircle2,
  Crosshair,
  Download,
  FileSpreadsheet,
  ImagePlus,
  MapPin,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Store,
  Trash2,
  Truck,
  Upload,
  UserPlus,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import api, { getErrorMessage } from '../api/client.js';
import ProductImage from '../components/ProductImage.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useLocation } from '../context/LocationContext.jsx';
import { useSocket } from '../context/SocketContext.jsx';
import { compressImageFile, normalizeImageUrl } from '../utils/image.js';
import { playOrderChime } from '../utils/sound.js';

const CATEGORIES = [
  { value: 'Kirana', label: 'Kirana' },
  { value: 'Dairy', label: 'Dairy' },
  { value: 'Bakery', label: 'Bakery' },
  { value: 'Medical', label: 'Pharmacy' },
  { value: 'Vegetables', label: 'Vegetables' },
  { value: 'Toy & Gifting', label: 'Toys & Gifts' },
  { value: 'Other', label: 'Other' },
];
const CATEGORY_LABEL_MAP = Object.fromEntries(CATEGORIES.map((c) => [c.value, c.label]));

function formatMerchantText(value) {
  if (!value) return '';
  const cleaned = String(value)
    .replace(/\s*,\s*/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned && cleaned === cleaned.toLowerCase()) {
    return cleaned.replace(/\b([a-z])/g, (ch) => ch.toUpperCase());
  }
  return cleaned;
}

const PRODUCT_CATEGORIES = [
  { value: 'Groceries', label: 'Groceries (Atta, Rice, Dal, Oil)' },
  { value: 'Dairy', label: 'Dairy (Milk, Curd, Paneer, Butter)' },
  { value: 'Vegetables & Fruits', label: 'Vegetables & Fruits' },
  { value: 'Snacks', label: 'Snacks (Chips, Biscuits, Namkeen)' },
  { value: 'Beverages', label: 'Beverages (Tea, Coffee, Cold Drinks)' },
  { value: 'Bakery', label: 'Bakery (Bread, Cakes, Rusks)' },
  { value: 'Personal Care', label: 'Personal Care (Soap, Shampoo)' },
  { value: 'Household', label: 'Household (Detergent, Cleaning)' },
  { value: 'Medical', label: 'Pharmacy (Medicines, First Aid)' },
  { value: 'Toy & Gifting', label: 'Toys & Gifts (Toys, Teddy, Gifts)' },
  { value: 'Stationery', label: 'Stationery (Notebooks, Pens)' },
  { value: 'General', label: 'General' },
];
const PRESET_CATEGORY_VALUES = new Set(PRODUCT_CATEGORIES.map((c) => c.value));
const CUSTOM_CATEGORY_VALUE = '__other__';

const STATUS_BADGE = {
  placed: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
  accepted: 'border-sky-500/30 bg-sky-500/10 text-sky-300',
  packed: 'border-indigo-500/30 bg-indigo-500/10 text-indigo-300',
  out_for_delivery: 'border-purple-500/30 bg-purple-500/10 text-purple-300',
  delivered: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400',
  cancelled: 'border-red-500/30 bg-red-500/10 text-red-400',
};

const INPUT_CLASS =
  'h-[42px] w-full rounded-xl border border-white/10 bg-[#1A1A1F] px-3.5 text-sm text-[#F5F2EB] placeholder:text-stone-500 focus:border-[#D4AF37] focus:outline-none';

export default function ShopkeeperDashboardPage() {
  const { user } = useAuth();
  const { socket } = useSocket();
  const { coords, refreshLocation } = useLocation();

  const [shop, setShop] = useState(null);
  const [products, setProducts] = useState([]);
  const [deliveryMen, setDeliveryMen] = useState([]);
  const [orders, setOrders] = useState([]);
  const [activeTab, setActiveTab] = useState('orders');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Bulk CSV/Excel catalogue upload state
  const [bulkUploading, setBulkUploading] = useState(false);
  const [bulkReport, setBulkReport] = useState(null);
  const [bulkFormatHint, setBulkFormatHint] = useState('');
  const [bannerPreviewError, setBannerPreviewError] = useState(false);

  // Create or Edit shop form
  const [editingShop, setEditingShop] = useState(false);
  const [shopForm, setShopForm] = useState({
    name: '',
    category: 'Kirana',
    area: '',
    pincode: '',
    address: '',
    phone: user?.phone || '',
    deliveryFee: 0,
    minOrder: 0,
    deliveryEnabled: true,
    deliveryRadiusKm: 10,
    bannerUrl: '',
    lat: '',
    lng: '',
  });
  const [uploadingBanner, setUploadingBanner] = useState(false);

  // Add product form
  const [productForm, setProductForm] = useState({
    name: '',
    price: '',
    unit: '',
    category: 'Groceries',
    customCategory: '',
    stockQty: '',
    imageUrl: '',
  });
  const [uploadingImage, setUploadingImage] = useState(false);
  const [previewError, setPreviewError] = useState(false);

  // Edit product form
  const [editingProductId, setEditingProductId] = useState(null);
  const [editForm, setEditForm] = useState({
    name: '',
    price: '',
    unit: '',
    category: 'Groceries',
    customCategory: '',
    stockQty: '',
    imageUrl: '',
  });
  const [uploadingEditImage, setUploadingEditImage] = useState(false);

  const [riderForm, setRiderForm] = useState({ name: '', phone: '', password: '' });
  const [selectedRiders, setSelectedRiders] = useState({});

  async function loadDashboard() {
    setLoading(true);
    setError('');
    try {
      const shopRes = await api.get('/shops/mine');
      const myShop = shopRes.data.shop;
      setShop(myShop);
      setShopForm({
        name: myShop.name,
        category: myShop.category,
        area: myShop.area,
        pincode: myShop.pincode,
        address: myShop.address,
        phone: myShop.phone,
        deliveryFee: myShop.deliveryFee || 0,
        minOrder: myShop.minOrder || 0,
        deliveryEnabled: myShop.deliveryEnabled !== false,
        deliveryRadiusKm: myShop.deliveryRadiusKm ?? 10,
        bannerUrl: myShop.bannerUrl || '',
        lat: myShop.location?.coordinates?.[1] ?? '',
        lng: myShop.location?.coordinates?.[0] ?? '',
      });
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

  async function handlePinCurrentGps(autoSaveIfShopExists = false) {
    setError('');
    const detected = (await refreshLocation(autoSaveIfShopExists)) || coords;
    if (!detected) {
      setError('Could not detect GPS location. Allow browser location access or enter Lat/Lng.');
      return;
    }
    setShopForm((f) => ({
      ...f,
      lat: Number(detected.lat.toFixed(6)),
      lng: Number(detected.lng.toFixed(6)),
    }));
    if (autoSaveIfShopExists && shop) {
      try {
        const res = await api.patch('/shops/mine', {
          lat: detected.lat,
          lng: detected.lng,
        });
        setShop(res.data.shop);
        flashNotice('Shop GPS pin saved! Nearby customers within 10–20 km can now discover you.');
      } catch (err) {
        setError(getErrorMessage(err, 'Could not save shop GPS location'));
      }
    } else {
      flashNotice('GPS coordinates filled in! Save your shop to publish the pin.');
    }
  }

  function handleDownloadCsvTemplate() {
    const csv = [
      'name,price,unit,category,stockQty,imageUrl,inStock',
      'Amul Taaza Milk,28,500 ml,Dairy,20,,true',
      'Aashirvaad Atta,240,5 kg,Groceries,15,,true',
      'Lays Classic Salted,20,52 g,Snacks,30,,true',
      'Plush Gift Teddy Bear,399,1 pc,Toy & Gifting,5,,true',
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'rationwala-catalogue-template.csv';
    link.click();
    URL.revokeObjectURL(url);
  }

  async function handleBulkCatalogueUpload(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const formatGuide =
      'Upload a .csv, .xlsx, or .xls sheet with columns name, price, unit, category, stockQty, imageUrl, inStock to import up to 500 items at once.';

    setError('');
    setBulkReport(null);
    setBulkFormatHint('');

    if (!/\.(csv|xlsx|xls)$/i.test(file.name || '')) {
      setError(`Unsupported file "${file.name}".`);
      setBulkFormatHint(formatGuide);
      return;
    }

    setBulkUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await api.post('/products/bulk', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setBulkReport(res.data);
      if (res.data?.skippedCount > 0) {
        setBulkFormatHint(formatGuide);
      }
      if (Array.isArray(res.data.products) && res.data.products.length > 0) {
        setProducts((prev) => [...res.data.products, ...prev]);
      }
      flashNotice(res.data.message || `Imported ${res.data.createdCount} products!`);
    } catch (err) {
      const data = err?.response?.data;
      if (data?.errors?.length) {
        setBulkReport(data);
      }
      setBulkFormatHint(formatGuide);
      setError(getErrorMessage(err, 'Bulk catalogue upload failed'));
    } finally {
      setBulkUploading(false);
    }
  }

  function validateShopForm() {
    if (!shopForm.name.trim()) return 'Enter your shop name.';
    if (!shopForm.area.trim()) return 'Enter your area or town.';
    if (!/^[0-9]{6}$/.test(String(shopForm.pincode).trim())) {
      return 'Pincode must be 6 digits (e.g. 201002).';
    }
    if (!shopForm.address.trim()) return 'Enter your shop address.';
    if (!/^[0-9]{10}$/.test(String(shopForm.phone).trim())) {
      return 'Shop phone must be a 10-digit mobile number.';
    }
    const radius = Number(shopForm.deliveryRadiusKm);
    if (!Number.isFinite(radius) || radius < 1 || radius > 20) {
      return 'Delivery range must be between 1 and 20 km.';
    }
    return '';
  }

  async function handleCreateShop(e) {
    e.preventDefault();
    setError('');
    const validationErr = validateShopForm();
    if (validationErr) {
      setError(validationErr);
      return;
    }
    try {
      const resolvedLat = shopForm.lat !== '' ? Number(shopForm.lat) : coords?.lat;
      const resolvedLng = shopForm.lng !== '' ? Number(shopForm.lng) : coords?.lng;
      await api.post('/shops', {
        ...shopForm,
        deliveryFee: Number(shopForm.deliveryFee) || 0,
        minOrder: Number(shopForm.minOrder) || 0,
        deliveryEnabled: Boolean(shopForm.deliveryEnabled),
        deliveryRadiusKm: Math.min(20, Math.max(1, Number(shopForm.deliveryRadiusKm) || 10)),
        ...(Number.isFinite(resolvedLat) && Number.isFinite(resolvedLng)
          ? { lat: resolvedLat, lng: resolvedLng }
          : {}),
      });
      socket?.emit('shop:join');
      await loadDashboard();
      flashNotice('Shop registered! Now add products and your delivery rider.');
    } catch (err) {
      setError(getErrorMessage(err, 'Could not create shop'));
    }
  }

  async function handleSaveShopEdit(e) {
    e.preventDefault();
    setError('');
    const validationErr = validateShopForm();
    if (validationErr) {
      setError(validationErr);
      return;
    }
    try {
      const payload = {
        ...shopForm,
        deliveryFee: Number(shopForm.deliveryFee) || 0,
        minOrder: Number(shopForm.minOrder) || 0,
        deliveryEnabled: Boolean(shopForm.deliveryEnabled),
        deliveryRadiusKm: Math.min(20, Math.max(1, Number(shopForm.deliveryRadiusKm) || 10)),
      };
      if (shopForm.lat !== '' && shopForm.lng !== '') {
        payload.lat = Number(shopForm.lat);
        payload.lng = Number(shopForm.lng);
      } else {
        delete payload.lat;
        delete payload.lng;
      }
      const res = await api.patch('/shops/mine', payload);
      setShop(res.data.shop);
      setEditingShop(false);
      flashNotice('Shop details updated!');
    } catch (err) {
      setError(getErrorMessage(err, 'Could not update shop details'));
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

  async function handleUpdateDeliverySettings(updates) {
    setError('');
    try {
      const res = await api.patch('/shops/mine', updates);
      setShop(res.data.shop);
      setShopForm((f) => ({
        ...f,
        deliveryEnabled: res.data.shop.deliveryEnabled !== false,
        deliveryRadiusKm: res.data.shop.deliveryRadiusKm ?? 10,
      }));
      if (updates.deliveryEnabled !== undefined) {
        flashNotice(
          res.data.shop.deliveryEnabled
            ? `Home delivery enabled (up to ${res.data.shop.deliveryRadiusKm} km)`
            : 'Home delivery paused — customers cannot place delivery orders'
        );
      } else if (updates.deliveryRadiusKm !== undefined) {
        flashNotice(`Delivery range updated to ${res.data.shop.deliveryRadiusKm} km`);
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Could not update delivery settings'));
    }
  }

  async function uploadPhoto(file) {
    const prepared = await compressImageFile(file);
    const formData = new FormData();
    formData.append('image', prepared);
    const res = await api.post('/uploads/product-image', formData);
    return res.data;
  }

  async function handleBannerUpload(e, autoSave = false) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type?.startsWith('image/')) {
      setError('Unsupported banner format. Upload a JPG, PNG, WebP, HEIC, or GIF image (max 10 MB).');
      return;
    }

    setError('');
    setBannerPreviewError(false);
    setUploadingBanner(true);
    try {
      const prepared = await compressImageFile(file, 1280);
      const formData = new FormData();
      formData.append('image', prepared);
      const res = await api.post('/uploads/shop-banner', formData);
      const nextUrl = res.data.bannerUrl;
      setShopForm((f) => ({ ...f, bannerUrl: nextUrl }));

      if (autoSave && shop) {
        const shopRes = await api.patch('/shops/mine', { bannerUrl: nextUrl });
        setShop(shopRes.data.shop);
        flashNotice('Shop banner updated! Customers now see your storefront photo.');
      } else {
        flashNotice('Shop banner uploaded! Save your shop to publish.');
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Could not upload shop banner'));
    } finally {
      setUploadingBanner(false);
    }
  }

  async function handleRemoveBanner(autoSave = false) {
    setShopForm((f) => ({ ...f, bannerUrl: '' }));
    if (autoSave && shop) {
      try {
        const res = await api.patch('/shops/mine', { bannerUrl: '' });
        setShop(res.data.shop);
        flashNotice('Shop banner removed');
      } catch (err) {
        setError(getErrorMessage(err, 'Could not remove shop banner'));
      }
    }
  }

  async function handleImageUpload(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type?.startsWith('image/')) {
      setError('Unsupported photo format. Upload a JPG, PNG, WebP, HEIC, or GIF image (max 10 MB).');
      return;
    }

    setError('');
    setPreviewError(false);
    setUploadingImage(true);
    try {
      const data = await uploadPhoto(file);
      setProductForm((f) => ({ ...f, imageUrl: data.imageUrl }));
      flashNotice(
        data.storage === 'cloudinary'
          ? 'Photo uploaded to cloud! Click Add Item to save.'
          : 'Photo uploaded! Click Add Item to save.'
      );
    } catch (err) {
      setError(getErrorMessage(err, 'Could not upload photo'));
    } finally {
      setUploadingImage(false);
    }
  }

  async function handleEditImageUpload(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type?.startsWith('image/')) {
      setError('Unsupported photo format. Upload a JPG, PNG, WebP, HEIC, or GIF image (max 10 MB).');
      return;
    }

    setError('');
    setUploadingEditImage(true);
    try {
      const data = await uploadPhoto(file);
      setEditForm((f) => ({ ...f, imageUrl: data.imageUrl }));
      flashNotice('New photo uploaded! Click Save to keep.');
    } catch (err) {
      setError(getErrorMessage(err, 'Could not upload photo'));
    } finally {
      setUploadingEditImage(false);
    }
  }

  async function handleAddProduct(e) {
    e.preventDefault();
    setError('');
    if (!productForm.name.trim()) {
      setError('Enter an item name.');
      return;
    }
    const price = Number(productForm.price);
    if (productForm.price === '' || !Number.isFinite(price) || price < 0) {
      setError('Price must be a valid number (0 or more).');
      return;
    }
    if (!productForm.unit.trim()) {
      setError('Enter item unit (e.g. 1 kg, 500 ml, 1 pc).');
      return;
    }
    if (productForm.stockQty !== '') {
      const sq = Number(productForm.stockQty);
      if (!Number.isInteger(sq) || sq < 0) {
        setError('Stock quantity must be a whole number (0 or more), or leave blank for unlimited.');
        return;
      }
    }
    const resolvedCategory =
      productForm.category === CUSTOM_CATEGORY_VALUE
        ? productForm.customCategory.trim()
        : productForm.category;
    if (!resolvedCategory) {
      setError('Please enter your custom product category');
      return;
    }
    try {
      const res = await api.post('/products', {
        name: productForm.name,
        price: Number(productForm.price),
        unit: productForm.unit,
        category: resolvedCategory,
        stockQty: productForm.stockQty === '' ? null : Number(productForm.stockQty),
        imageUrl: normalizeImageUrl(productForm.imageUrl),
      });
      setProducts((prev) => [...prev, res.data.product]);
      setProductForm({
        name: '',
        price: '',
        unit: '',
        category: 'Groceries',
        customCategory: '',
        stockQty: '',
        imageUrl: '',
      });
      setPreviewError(false);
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
    const existingCat = (product.category || 'General').trim();
    const isPreset = PRESET_CATEGORY_VALUES.has(existingCat);
    setEditingProductId(product._id);
    setEditForm({
      name: product.name,
      price: String(product.price),
      unit: product.unit,
      category: isPreset ? existingCat : CUSTOM_CATEGORY_VALUE,
      customCategory: isPreset ? '' : existingCat,
      stockQty:
        product.stockQty !== null && product.stockQty !== undefined
          ? String(product.stockQty)
          : '',
      imageUrl: product.imageUrl || '',
    });
  }

  async function handleSaveEdit(productId) {
    setError('');
    const resolvedCategory =
      editForm.category === CUSTOM_CATEGORY_VALUE
        ? editForm.customCategory.trim()
        : editForm.category;
    if (!resolvedCategory) {
      setError('Please enter your custom product category');
      return;
    }
    try {
      const res = await api.patch(`/products/${productId}`, {
        name: editForm.name,
        price: Number(editForm.price),
        unit: editForm.unit,
        category: resolvedCategory,
        stockQty: editForm.stockQty === '' ? null : Number(editForm.stockQty),
        imageUrl: normalizeImageUrl(editForm.imageUrl),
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
    if (!riderForm.name.trim()) {
      setError('Enter the delivery rider name.');
      return;
    }
    if (!/^[0-9]{10}$/.test(String(riderForm.phone).trim())) {
      setError('Rider phone must be a 10-digit mobile number.');
      return;
    }
    if (String(riderForm.password).length < 6) {
      setError('Initial password must be at least 6 characters.');
      return;
    }
    try {
      const res = await api.post('/auth/delivery-men', riderForm);
      setDeliveryMen((prev) => [...prev, res.data.deliveryMan]);
      setRiderForm({ name: '', phone: '', password: '' });
      flashNotice('Delivery rider added! Share their phone so they can sign in via OTP.');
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

  async function handleDeletePastOrder(orderId) {
    if (!window.confirm('Delete this past order from your shop history?')) return;
    setError('');
    try {
      await api.delete(`/orders/${orderId}`);
      setOrders((prev) => prev.filter((o) => o._id !== orderId));
      flashNotice('Past order deleted from your history');
    } catch (err) {
      setError(getErrorMessage(err, 'Could not delete past order'));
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
    return <p className="py-16 text-center text-sm text-stone-400">Loading shop atelier...</p>;
  }

  if (!shop) {
    return (
      <div className="mx-auto max-w-xl rounded-3xl border border-white/10 bg-[#141417] p-6 shadow-2xl animate-fade-up sm:p-7">
        <div className="flex items-center gap-2.5 text-[#D4AF37]">
          <Store className="h-6 w-6" />
          <h1 className="font-serif text-2xl font-semibold text-[#F5F2EB]">
            Set Up Your Local Shop
          </h1>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
            {error}
          </div>
        )}

        <form noValidate onSubmit={handleCreateShop} className="mt-5 space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-stone-300">Shop Name *</label>
              <input
                type="text"
                required
                placeholder="e.g. Sharma Toy & Gifting"
                value={shopForm.name}
                onChange={(e) => setShopForm((f) => ({ ...f, name: e.target.value }))}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-stone-300">Category *</label>
              <select
                value={shopForm.category}
                onChange={(e) => setShopForm((f) => ({ ...f, category: e.target.value }))}
                className={INPUT_CLASS}
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat.value} value={cat.value}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-stone-300">
                Area / Town *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Shastri Nagar"
                value={shopForm.area}
                onChange={(e) => setShopForm((f) => ({ ...f, area: e.target.value }))}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-stone-300">
                6-Digit Pincode *
              </label>
              <input
                type="text"
                required
                maxLength={6}
                placeholder="e.g. 201002"
                value={shopForm.pincode}
                onChange={(e) => setShopForm((f) => ({ ...f, pincode: e.target.value }))}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-stone-300">
              Full Shop Address *
            </label>
            <input
              type="text"
              required
              placeholder="Shop No. 12, Main Market Road"
              value={shopForm.address}
              onChange={(e) => setShopForm((f) => ({ ...f, address: e.target.value }))}
              className={INPUT_CLASS}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-stone-300">Shop Phone *</label>
              <input
                type="tel"
                required
                maxLength={10}
                value={shopForm.phone}
                onChange={(e) => setShopForm((f) => ({ ...f, phone: e.target.value }))}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-stone-300">
                Delivery Fee (₹)
              </label>
              <input
                type="number"
                min={0}
                value={shopForm.deliveryFee}
                onChange={(e) => setShopForm((f) => ({ ...f, deliveryFee: e.target.value }))}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-stone-300">
                Min Order (₹)
              </label>
              <input
                type="number"
                min={0}
                value={shopForm.minOrder}
                onChange={(e) => setShopForm((f) => ({ ...f, minOrder: e.target.value }))}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="rounded-2xl border border-[#D4AF37]/25 bg-[#121216] p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-[#F5F2EB]">
                <MapPin className="h-3.5 w-3.5 text-[#D4AF37]" />
                Shop GPS Pin (for 10–20 km nearby discovery)
              </p>
              <button
                type="button"
                onClick={() => handlePinCurrentGps(false)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/15 px-3 py-1 text-[11px] font-semibold text-[#D4AF37] hover:bg-[#D4AF37] hover:text-black"
              >
                <Crosshair className="h-3 w-3" />
                Use My Current GPS
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="number"
                step="any"
                placeholder="Latitude (e.g. 28.9845)"
                value={shopForm.lat}
                onChange={(e) => setShopForm((f) => ({ ...f, lat: e.target.value }))}
                className={INPUT_CLASS}
              />
              <input
                type="number"
                step="any"
                placeholder="Longitude (e.g. 77.7064)"
                value={shopForm.lng}
                onChange={(e) => setShopForm((f) => ({ ...f, lng: e.target.value }))}
                className={INPUT_CLASS}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-2.5">
              <label className="flex cursor-pointer items-center gap-2 text-xs text-stone-200">
                <input
                  type="checkbox"
                  checked={shopForm.deliveryEnabled}
                  onChange={(e) =>
                    setShopForm((f) => ({ ...f, deliveryEnabled: e.target.checked }))
                  }
                  className="h-4 w-4 accent-[#D4AF37]"
                />
                Offer Home Delivery
              </label>
              <div className="flex items-center gap-2 text-xs text-stone-300">
                <span>Max Range (1–20 km):</span>
                <input
                  type="number"
                  min={1}
                  max={20}
                  disabled={!shopForm.deliveryEnabled}
                  value={shopForm.deliveryRadiusKm}
                  onChange={(e) =>
                    setShopForm((f) => ({ ...f, deliveryRadiusKm: e.target.value }))
                  }
                  className="w-20 rounded-xl border border-white/10 bg-[#1A1A1F] px-2.5 py-1.5 text-center text-xs text-[#F5F2EB] focus:border-[#D4AF37] focus:outline-none disabled:opacity-40"
                />
              </div>
            </div>
          </div>

            <div className="rounded-2xl border border-white/10 bg-[#121216] p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-[#F5F2EB]">
                <ImagePlus className="h-3.5 w-3.5 text-[#D4AF37]" />
                Shop Banner / Photo (Optional)
              </p>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/15 px-3 py-1 text-[11px] font-semibold text-[#D4AF37] hover:bg-[#D4AF37] hover:text-black">
                <Upload className="h-3 w-3" />
                {uploadingBanner ? 'Uploading...' : 'Upload Photo'}
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleBannerUpload(e, false)}
                  className="hidden"
                />
              </label>
            </div>
            <input
              type="text"
              placeholder="Shop banner URL (optional)"
              value={shopForm.bannerUrl}
              onChange={(e) => {
                setBannerPreviewError(false);
                setShopForm((f) => ({ ...f, bannerUrl: e.target.value }));
              }}
              className={INPUT_CLASS}
            />
            {shopForm.bannerUrl && (
              <div className="relative h-28 overflow-hidden rounded-xl border border-white/10">
                <ProductImage
                  src={shopForm.bannerUrl}
                  alt={shopForm.name || 'Shop banner'}
                  category={shopForm.category}
                  onLoadError={() => setBannerPreviewError(true)}
                />
                <button
                  type="button"
                  onClick={() => handleRemoveBanner(false)}
                  className="absolute right-2 top-2 rounded-full bg-black/75 px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-red-600"
                >
                  Remove
                </button>
              </div>
            )}
            {bannerPreviewError && shopForm.bannerUrl && (
              <p className="text-xs text-amber-300">
                Could not preview this URL — use a direct JPG, PNG, WebP, or GIF image link (or
                upload a file above).
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={uploadingBanner}
            className="w-full rounded-full bg-[#D4AF37] py-3 text-xs font-bold uppercase tracking-wider text-black transition hover:bg-[#E5C158] disabled:opacity-60"
          >
            Create Shop &amp; Open for Orders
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
    <div className="space-y-6 animate-fade-up">
      {/* Shop Header & Open/Close Toggle */}
      <section className="rounded-3xl border border-white/10 bg-gradient-to-br from-[#16161B] to-[#101014] p-5 sm:p-6">
        {shop.bannerUrl && (
          <div className="relative mb-4 h-32 w-full overflow-hidden rounded-2xl border border-white/10 sm:h-44">
            <ProductImage
              src={shop.bannerUrl}
              alt={`${shop.name} banner`}
              category={shop.category}
              className="h-full w-full object-cover"
            />
            <div className="absolute bottom-2.5 right-2.5 flex items-center gap-2">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-black/75 px-3 py-1.5 text-[11px] font-semibold text-white backdrop-blur-sm transition hover:bg-black">
                <ImagePlus className="h-3.5 w-3.5 text-[#D4AF37]" />
                <span>{uploadingBanner ? 'Uploading...' : 'Change Banner'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleBannerUpload(e, true)}
                  className="hidden"
                />
              </label>
              <button
                type="button"
                onClick={() => handleRemoveBanner(true)}
                className="rounded-full bg-black/75 px-2.5 py-1.5 text-[11px] font-semibold text-red-300 backdrop-blur-sm transition hover:bg-red-600 hover:text-white"
              >
                Remove
              </button>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-[#D4AF37]">
                {CATEGORY_LABEL_MAP[shop.category] || shop.category}
              </span>
              <span className="text-xs text-stone-400">
                {formatMerchantText(shop.area)}, {shop.pincode}
              </span>
            </div>
            <h1 className="mt-2 break-words font-serif text-2xl font-semibold text-[#F5F2EB] sm:text-3xl">
              {formatMerchantText(shop.name)}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!shop.bannerUrl && (
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-3 py-2 text-xs font-semibold text-[#D4AF37] transition hover:bg-[#D4AF37] hover:text-black">
                <ImagePlus className="h-3.5 w-3.5" />
                <span>{uploadingBanner ? 'Uploading...' : 'Add Banner'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleBannerUpload(e, true)}
                  className="hidden"
                />
              </label>
            )}
            <button
              type="button"
              onClick={() => handlePinCurrentGps(true)}
              className={`flex items-center gap-1.5 rounded-full border px-3 py-2 text-xs font-semibold transition ${
                shop.location?.coordinates?.length === 2
                  ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                  : 'border-amber-500/40 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
              }`}
            >
              <Crosshair className="h-3.5 w-3.5" />
              {shop.location?.coordinates?.length === 2 ? 'Update GPS Pin' : 'Pin Shop GPS'}
            </button>
            <button
              type="button"
              onClick={() => setEditingShop((e) => !e)}
              className="flex items-center gap-1.5 rounded-full border border-white/15 bg-[#1A1A1F] px-3 py-2 text-xs font-semibold text-stone-200 transition hover:border-[#D4AF37]/50"
            >
              <Pencil className="h-3.5 w-3.5" />
              {editingShop ? 'Close Edit' : 'Edit Shop'}
            </button>
            <button
              type="button"
              onClick={loadDashboard}
              className="flex items-center gap-1.5 rounded-full border border-white/15 bg-[#1A1A1F] px-3 py-2 text-xs font-semibold text-stone-200 transition hover:border-[#D4AF37]/50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
            <button
              type="button"
              onClick={handleToggleOpen}
              className={`rounded-full px-3.5 py-2 text-xs font-bold uppercase tracking-wider transition ${
                shop.isOpen
                  ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                  : 'border border-red-500/40 bg-red-500/15 text-red-300 hover:bg-red-500/25'
              }`}
            >
              {shop.isOpen ? 'Shop OPEN' : 'Shop CLOSED'}
            </button>
          </div>
        </div>

        {/* Shopkeeper Delivery Range & Deliver / Not Deliver Controls */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#0A0A0B]/70 px-4 py-3 text-xs">
          <div className="flex flex-wrap items-center gap-2.5">
            <Truck className="h-4 w-4 text-[#D4AF37]" />
            <span className="font-semibold text-[#F5F2EB]">Delivery Service:</span>
            <button
              type="button"
              onClick={() =>
                handleUpdateDeliverySettings({
                  deliveryEnabled: shop.deliveryEnabled === false,
                })
              }
              className={`rounded-full border px-3 py-1 text-[11px] font-bold uppercase tracking-wider transition ${
                shop.deliveryEnabled !== false
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                  : 'border-red-500/40 bg-red-500/15 text-red-300 hover:bg-red-500/25'
              }`}
            >
              {shop.deliveryEnabled !== false ? 'Delivering: ON' : 'Not Delivering (OFF)'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-stone-400">Deliver within:</span>
            {[2, 5, 10, 15, 20].map((km) => (
              <button
                key={km}
                type="button"
                disabled={shop.deliveryEnabled === false}
                onClick={() => handleUpdateDeliverySettings({ deliveryRadiusKm: km })}
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                  (shop.deliveryRadiusKm ?? 10) === km && shop.deliveryEnabled !== false
                    ? 'rw-radius-pill-active border border-[#D4AF37] bg-[#D4AF37]/15 text-[#D4AF37]'
                    : 'border border-white/15 bg-[#18181D] text-stone-300 hover:border-[#D4AF37]/50'
                }`}
              >
                {km} km
              </button>
            ))}
          </div>
        </div>

        {/* Inline Edit Shop Details */}
        {editingShop && (
          <form
            noValidate
            onSubmit={handleSaveShopEdit}
            className="mt-5 grid gap-3 rounded-2xl border border-white/10 bg-[#0A0A0B]/70 p-4 sm:grid-cols-12"
          >
            <div className="sm:col-span-4">
              <label className="mb-1 block text-[11px] text-stone-400">Shop Name</label>
              <input
                type="text"
                required
                value={shopForm.name}
                onChange={(e) => setShopForm((f) => ({ ...f, name: e.target.value }))}
                className={INPUT_CLASS}
              />
            </div>
            <div className="sm:col-span-4">
              <label className="mb-1 block text-[11px] text-stone-400">Category</label>
              <select
                value={shopForm.category}
                onChange={(e) => setShopForm((f) => ({ ...f, category: e.target.value }))}
                className={INPUT_CLASS}
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat.value} value={cat.value}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-4">
              <label className="mb-1 block text-[11px] text-stone-400">Pincode</label>
              <input
                type="text"
                required
                maxLength={6}
                value={shopForm.pincode}
                onChange={(e) => setShopForm((f) => ({ ...f, pincode: e.target.value }))}
                className={INPUT_CLASS}
              />
            </div>
            <div className="sm:col-span-4">
              <label className="mb-1 block text-[11px] text-stone-400">Area / Town</label>
              <input
                type="text"
                required
                value={shopForm.area}
                onChange={(e) => setShopForm((f) => ({ ...f, area: e.target.value }))}
                className={INPUT_CLASS}
              />
            </div>
            <div className="sm:col-span-4">
              <label className="mb-1 block text-[11px] text-stone-400">Delivery Fee (₹)</label>
              <input
                type="number"
                min={0}
                value={shopForm.deliveryFee}
                onChange={(e) => setShopForm((f) => ({ ...f, deliveryFee: e.target.value }))}
                className={INPUT_CLASS}
              />
            </div>
            <div className="sm:col-span-4">
              <label className="mb-1 block text-[11px] text-stone-400">Min Order (₹)</label>
              <input
                type="number"
                min={0}
                value={shopForm.minOrder}
                onChange={(e) => setShopForm((f) => ({ ...f, minOrder: e.target.value }))}
                className={INPUT_CLASS}
              />
            </div>
            <div className="sm:col-span-6">
              <label className="mb-1 block text-[11px] text-stone-400">Address</label>
              <input
                type="text"
                required
                value={shopForm.address}
                onChange={(e) => setShopForm((f) => ({ ...f, address: e.target.value }))}
                className={INPUT_CLASS}
              />
            </div>
            <div className="sm:col-span-3">
              <label className="mb-1 block text-[11px] text-stone-400">Shop Latitude</label>
              <input
                type="number"
                step="any"
                placeholder="28.9845"
                value={shopForm.lat}
                onChange={(e) => setShopForm((f) => ({ ...f, lat: e.target.value }))}
                className={INPUT_CLASS}
              />
            </div>
            <div className="sm:col-span-3">
              <label className="mb-1 block text-[11px] text-stone-400">Shop Longitude</label>
              <input
                type="number"
                step="any"
                placeholder="77.7064"
                value={shopForm.lng}
                onChange={(e) => setShopForm((f) => ({ ...f, lng: e.target.value }))}
                className={INPUT_CLASS}
              />
            </div>
            <div className="sm:col-span-4">
              <label className="mb-1 block text-[11px] text-stone-400">
                Delivery Range (1–20 km)
              </label>
              <input
                type="number"
                min={1}
                max={20}
                value={shopForm.deliveryRadiusKm}
                onChange={(e) =>
                  setShopForm((f) => ({ ...f, deliveryRadiusKm: e.target.value }))
                }
                className={INPUT_CLASS}
              />
            </div>
            <div className="flex items-end pb-2 sm:col-span-8">
              <label className="flex cursor-pointer items-center gap-2 text-xs text-stone-200">
                <input
                  type="checkbox"
                  checked={shopForm.deliveryEnabled}
                  onChange={(e) =>
                    setShopForm((f) => ({ ...f, deliveryEnabled: e.target.checked }))
                  }
                  className="h-4 w-4 accent-[#D4AF37]"
                />
                Allow home delivery orders within this range
              </label>
            </div>
            <div className="sm:col-span-12 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-[11px] text-stone-400">Shop Banner / Storefront Photo</label>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/15 bg-[#1A1A1F] px-3 py-1 text-[11px] font-semibold text-stone-200 hover:border-[#D4AF37]/50">
                  <ImagePlus className="h-3.5 w-3.5 text-[#D4AF37]" />
                  <span>{uploadingBanner ? 'Uploading...' : 'Upload Banner'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleBannerUpload(e, false)}
                    className="hidden"
                  />
                </label>
              </div>
              <div className="flex items-center gap-2.5">
                <input
                  type="text"
                  placeholder="Shop banner URL (optional)"
                  value={shopForm.bannerUrl}
                  onChange={(e) => {
                    setBannerPreviewError(false);
                    setShopForm((f) => ({ ...f, bannerUrl: e.target.value }));
                  }}
                  className={INPUT_CLASS}
                />
                {shopForm.bannerUrl && (
                  <button
                    type="button"
                    onClick={() => handleRemoveBanner(false)}
                    className="shrink-0 rounded-xl border border-red-500/35 px-3 py-2 text-xs text-red-300 hover:bg-red-500/15"
                  >
                    Clear
                  </button>
                )}
              </div>
              {bannerPreviewError && shopForm.bannerUrl && (
                <p className="text-xs text-amber-300">
                  Could not preview this URL — use a direct JPG, PNG, WebP, or GIF image link (or
                  upload a file above).
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 sm:col-span-12">
              <button
                type="button"
                onClick={() => handlePinCurrentGps(false)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-3.5 py-2 text-xs font-semibold text-[#D4AF37] hover:bg-[#D4AF37] hover:text-black"
              >
                <Crosshair className="h-3.5 w-3.5" />
                Fill My Current GPS
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#D4AF37] px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-black hover:bg-[#E5C158]"
              >
                Save Shop
              </button>
            </div>
          </form>
        )}

        {/* Summary KPIs */}
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-white/10 bg-[#0A0A0B]/70 p-3.5 sm:p-4">
            <p className="text-[11px] uppercase tracking-wider text-stone-400">Active Orders</p>
            <p className="mt-1 font-serif text-2xl font-semibold text-[#F5F2EB]">
              {activeOrdersCount}
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-[#0A0A0B]/70 p-3.5 sm:p-4">
            <p className="text-[11px] uppercase tracking-wider text-stone-400">Catalog Items</p>
            <p className="mt-1 font-serif text-2xl font-semibold text-[#F5F2EB]">
              {products.length}
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-[#0A0A0B]/70 p-3.5 sm:p-4">
            <p className="text-[11px] uppercase tracking-wider text-stone-400">My Riders</p>
            <p className="mt-1 font-serif text-2xl font-semibold text-[#F5F2EB]">
              {deliveryMen.length}
            </p>
          </div>
          <div className="rounded-2xl border border-[#D4AF37]/30 bg-[#D4AF37]/10 p-3.5 sm:p-4">
            <p className="text-[11px] uppercase tracking-wider text-[#D4AF37]">COD Cash</p>
            <p className="mt-1 font-serif text-2xl font-semibold text-[#D4AF37]">
              ₹{totalCashCollected}
            </p>
          </div>
        </div>
      </section>

      {error && (
        <div className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
          {notice}
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-2 overflow-x-auto border-b border-white/10 pb-3">
        {[
          { id: 'orders', label: `Orders (${orders.length})`, icon: CheckCircle2 },
          { id: 'products', label: `Products (${products.length})`, icon: Package },
          { id: 'riders', label: `Delivery Team (${deliveryMen.length})`, icon: Truck },
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold uppercase tracking-wider transition ${
                activeTab === tab.id
                  ? 'bg-[#D4AF37] text-black'
                  : 'border border-white/10 bg-[#141417] text-stone-300 hover:border-[#D4AF37]/40'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: ORDERS */}
      {activeTab === 'orders' && (
        <section className="space-y-4">
          {orders.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-white/15 bg-[#141417] p-12 text-center text-sm text-stone-400">
              No orders yet. Once customers order from your shop, they will chime in live here.
            </div>
          ) : (
            orders.map((order) => (
              <div key={order._id} className="rounded-2xl border border-white/10 bg-[#141417] p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-[#F5F2EB]">
                      {order.customerId?.name || 'Customer'} •{' '}
                      <a href={`tel:${order.address.phone}`} className="text-[#D4AF37] underline">
                        {order.address.phone}
                      </a>
                    </p>
                    <p className="mt-0.5 break-words text-xs text-stone-400">
                      {order.address.street} ({order.address.landmark})
                    </p>
                    <p className="mt-0.5 text-[11px] text-stone-500">
                      {new Date(order.createdAt).toLocaleString()}
                    </p>
                  </div>

                  <div className="text-right">
                    <span
                      className={`inline-block rounded-full border px-3 py-0.5 text-xs font-semibold ${
                        STATUS_BADGE[order.status] || 'border-white/15 bg-white/5 text-stone-300'
                      }`}
                    >
                      {order.status.replaceAll('_', ' ')}
                    </span>
                    <p className="mt-1.5 text-base font-bold text-[#D4AF37]">
                      ₹{order.totalAmount} ({order.paymentMethod})
                    </p>
                  </div>
                </div>

                <ul className="mt-3 space-y-1 rounded-xl border border-white/5 bg-[#0A0A0B]/70 p-3 text-xs text-stone-300">
                  {order.items.map((item, idx) => (
                    <li key={idx}>
                      {item.qty}× {item.name} — ₹{item.price * item.qty}
                    </li>
                  ))}
                </ul>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  {order.status === 'placed' && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleOrderStatus(order._id, 'accepted')}
                        className="rounded-full bg-[#D4AF37] px-4 py-1.5 text-xs font-bold text-black hover:bg-[#E5C158]"
                      >
                        Accept Order
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOrderStatus(order._id, 'cancelled')}
                        className="rounded-full border border-red-500/30 px-4 py-1.5 text-xs font-semibold text-red-400 hover:bg-red-500/10"
                      >
                        Reject / Cancel
                      </button>
                    </>
                  )}

                  {order.status === 'accepted' && (
                    <button
                      type="button"
                      onClick={() => handleOrderStatus(order._id, 'packed')}
                      className="rounded-full border border-indigo-400/40 bg-indigo-500/15 px-4 py-1.5 text-xs font-semibold text-indigo-300 hover:bg-indigo-500/25"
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
                          className="rounded-full border border-amber-500/30 bg-amber-500/10 px-3.5 py-1.5 text-xs font-semibold text-amber-300"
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
                            className="rounded-full border border-white/15 bg-[#1A1A1F] px-3.5 py-1.5 text-xs text-[#F5F2EB]"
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
                            className="rounded-full bg-[#D4AF37] px-4 py-1.5 text-xs font-bold text-black hover:bg-[#E5C158]"
                          >
                            Assign &amp; Dispatch
                          </button>
                        </>
                      )}
                    </div>
                  )}

                  {order.deliveryManId && (
                    <span className="text-xs text-stone-400">
                      Assigned Rider:{' '}
                      <strong className="text-[#F5F2EB]">{order.deliveryManId.name}</strong> (
                      {order.deliveryManId.phone})
                      {order.cashCollected ? ' • COD Cash Collected' : ''}
                    </span>
                  )}

                  {['delivered', 'cancelled'].includes(order.status) && (
                    <button
                      type="button"
                      onClick={() => handleDeletePastOrder(order._id)}
                      className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-red-500/35 bg-red-500/10 px-3.5 py-1.5 text-xs font-semibold text-red-300 transition hover:bg-red-500 hover:text-white"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete Past Order
                    </button>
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
          {/* Bulk Catalogue Upload (CSV / Excel) */}
          <div className="rounded-2xl border border-[#D4AF37]/30 bg-gradient-to-br from-[#17171D] to-[#121216] p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#D4AF37]">
                <FileSpreadsheet className="h-4 w-4" />
                Bulk Catalogue Upload (CSV / Excel)
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadCsvTemplate}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#1A1A1F] px-3.5 py-2 text-xs font-semibold text-stone-200 transition hover:border-[#D4AF37]/50 hover:text-[#D4AF37]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Sample CSV
                </button>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#D4AF37] px-4 py-2 text-xs font-bold uppercase tracking-wider text-black transition hover:bg-[#E5C158]">
                  <Upload className="h-3.5 w-3.5" />
                  <span>{bulkUploading ? 'Importing...' : 'Upload CSV / Excel'}</span>
                  <input
                    type="file"
                    accept=".csv,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
                    disabled={bulkUploading}
                    onChange={handleBulkCatalogueUpload}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {bulkFormatHint && (
              <div className="mt-3 rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 text-xs text-amber-200">
                {bulkFormatHint}
              </div>
            )}

            {bulkReport && (
              <div className="mt-3 rounded-xl border border-white/10 bg-[#0A0A0B]/70 p-3 text-xs">
                <p className="font-semibold text-[#F5F2EB]">
                  Imported:{' '}
                  <span className="text-emerald-400">{bulkReport.createdCount || 0}</span> •
                  Skipped:{' '}
                  <span className="text-amber-300">{bulkReport.skippedCount || 0}</span>
                </p>
                {Array.isArray(bulkReport.errors) && bulkReport.errors.length > 0 && (
                  <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-red-300">
                    {bulkReport.errors.map((msg, i) => (
                      <li key={i}>{msg}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          <form
            noValidate
            onSubmit={handleAddProduct}
            className="grid gap-3 rounded-2xl border border-white/10 bg-[#141417] p-4 sm:grid-cols-12 sm:p-5"
          >
            <div className="sm:col-span-3">
              <label className="mb-1 block text-[11px] font-medium text-stone-400">
                Item Name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Amul Gold Milk, Gift Teddy"
                value={productForm.name}
                onChange={(e) => setProductForm((f) => ({ ...f, name: e.target.value }))}
                className={INPUT_CLASS}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-medium text-stone-400">
                Price (₹) *
              </label>
              <input
                type="number"
                required
                min={0}
                placeholder="e.g. 60"
                value={productForm.price}
                onChange={(e) => setProductForm((f) => ({ ...f, price: e.target.value }))}
                className={INPUT_CLASS}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-medium text-stone-400">Unit *</label>
              <input
                type="text"
                required
                placeholder="1 pc, 500 ml, 5 kg"
                value={productForm.unit}
                onChange={(e) => setProductForm((f) => ({ ...f, unit: e.target.value }))}
                className={INPUT_CLASS}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-medium text-stone-400">
                Stock (blank = ∞)
              </label>
              <input
                type="number"
                min={0}
                placeholder="e.g. 10"
                value={productForm.stockQty}
                onChange={(e) => setProductForm((f) => ({ ...f, stockQty: e.target.value }))}
                className={INPUT_CLASS}
              />
            </div>
            <div className="sm:col-span-3">
              <label className="mb-1 block text-[11px] font-medium text-stone-400">
                Category *
              </label>
              <select
                value={productForm.category}
                onChange={(e) =>
                  setProductForm((f) => ({
                    ...f,
                    category: e.target.value,
                    customCategory:
                      e.target.value === CUSTOM_CATEGORY_VALUE ? f.customCategory : '',
                  }))
                }
                className={`${INPUT_CLASS} truncate`}
              >
                {PRODUCT_CATEGORIES.map((cat) => (
                  <option key={cat.value} value={cat.value}>
                    {cat.label}
                  </option>
                ))}
                <option value={CUSTOM_CATEGORY_VALUE}>Other (Write custom category...)</option>
              </select>
            </div>

            {productForm.category === CUSTOM_CATEGORY_VALUE && (
              <div className="sm:col-span-12">
                <label className="mb-1 block text-[11px] font-medium text-[#D4AF37]">
                  Custom Product Category *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Write your category (e.g. Pooja Samagri, Pet Food, Cold Pressed Oils)"
                  value={productForm.customCategory}
                  onChange={(e) =>
                    setProductForm((f) => ({ ...f, customCategory: e.target.value }))
                  }
                  className={INPUT_CLASS}
                />
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 sm:col-span-10">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/15 bg-[#1A1A1F] px-3.5 py-2 text-xs font-medium text-stone-200 transition hover:border-[#D4AF37]/50">
                <ImagePlus className="h-4 w-4 text-[#D4AF37]" />
                <span>{uploadingImage ? 'Uploading...' : 'Upload Photo'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="hidden"
                />
              </label>
              <input
                type="text"
                placeholder="Image URL (optional)"
                value={productForm.imageUrl}
                onChange={(e) => {
                  setPreviewError(false);
                  setProductForm((f) => ({ ...f, imageUrl: e.target.value }));
                }}
                className="min-w-[180px] flex-1 rounded-full border border-white/10 bg-[#1A1A1F] px-3.5 py-2 text-xs text-[#F5F2EB] placeholder:text-stone-500"
              />
              {productForm.imageUrl && (
                <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-white/15">
                  <ProductImage
                    src={productForm.imageUrl}
                    alt={productForm.name || 'Preview'}
                    onLoadError={() => setPreviewError(true)}
                  />
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={uploadingImage}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-[#D4AF37] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-black transition hover:bg-[#E5C158] disabled:opacity-60 sm:col-span-2"
            >
              <Plus className="h-4 w-4" />
              Add Item
            </button>

            {previewError && productForm.imageUrl && (
              <p className="text-xs text-amber-300 sm:col-span-12">
                Could not preview this URL — make sure it is a direct image link (or upload a file
                using the button above).
              </p>
            )}
          </form>

          {products.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-white/15 bg-[#141417] p-10 text-center text-sm text-stone-400">
              No products yet. Add your first item above!
            </div>
          ) : (
            <div className="divide-y divide-white/10 rounded-2xl border border-white/10 bg-[#141417]">
              {products.map((product) => (
                <div key={product._id} className="p-4">
                  {editingProductId === product._id ? (
                    <div className="grid gap-2.5 sm:grid-cols-12">
                      <input
                        type="text"
                        placeholder="Item name"
                        value={editForm.name}
                        onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))}
                        className={`${INPUT_CLASS} sm:col-span-4`}
                      />
                      <input
                        type="number"
                        placeholder="Price"
                        value={editForm.price}
                        onChange={(e) => setEditForm((f) => ({ ...f, price: e.target.value }))}
                        className={`${INPUT_CLASS} sm:col-span-2`}
                      />
                      <input
                        type="text"
                        placeholder="Unit"
                        value={editForm.unit}
                        onChange={(e) => setEditForm((f) => ({ ...f, unit: e.target.value }))}
                        className={`${INPUT_CLASS} sm:col-span-2`}
                      />
                      <input
                        type="number"
                        min={0}
                        placeholder="Stock (blank=∞)"
                        value={editForm.stockQty}
                        onChange={(e) => setEditForm((f) => ({ ...f, stockQty: e.target.value }))}
                        className={`${INPUT_CLASS} sm:col-span-2`}
                      />
                      <select
                        value={editForm.category}
                        onChange={(e) =>
                          setEditForm((f) => ({
                            ...f,
                            category: e.target.value,
                            customCategory:
                              e.target.value === CUSTOM_CATEGORY_VALUE ? f.customCategory : '',
                          }))
                        }
                        className={`${INPUT_CLASS} sm:col-span-2`}
                      >
                        {PRODUCT_CATEGORIES.map((cat) => (
                          <option key={cat.value} value={cat.value}>
                            {cat.label}
                          </option>
                        ))}
                        <option value={CUSTOM_CATEGORY_VALUE}>
                          Other (Write custom category...)
                        </option>
                      </select>
                      {editForm.category === CUSTOM_CATEGORY_VALUE && (
                        <input
                          type="text"
                          required
                          placeholder="Write custom category (e.g. Pooja Samagri)"
                          value={editForm.customCategory}
                          onChange={(e) =>
                            setEditForm((f) => ({ ...f, customCategory: e.target.value }))
                          }
                          className={`${INPUT_CLASS} sm:col-span-12`}
                        />
                      )}
                      <div className="flex flex-wrap items-center gap-2 sm:col-span-9">
                        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/15 bg-[#1A1A1F] px-3 py-1.5 text-xs text-stone-200">
                          <ImagePlus className="h-3.5 w-3.5 text-[#D4AF37]" />
                          <span>{uploadingEditImage ? 'Uploading...' : 'Upload Photo'}</span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleEditImageUpload}
                            className="hidden"
                          />
                        </label>
                        <input
                          type="text"
                          placeholder="Image URL"
                          value={editForm.imageUrl}
                          onChange={(e) => setEditForm((f) => ({ ...f, imageUrl: e.target.value }))}
                          className="min-w-[160px] flex-1 rounded-full border border-white/10 bg-[#1A1A1F] px-3 py-1.5 text-xs text-[#F5F2EB]"
                        />
                      </div>
                      <div className="flex gap-1.5 sm:col-span-3">
                        <button
                          type="button"
                          disabled={uploadingEditImage}
                          onClick={() => handleSaveEdit(product._id)}
                          className="flex-1 rounded-xl bg-[#D4AF37] px-2 py-2 text-xs font-bold text-black disabled:opacity-60"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingProductId(null)}
                          className="rounded-xl border border-white/15 px-3 py-2 text-xs text-stone-300"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-white/10">
                          <ProductImage src={product.imageUrl} alt={product.name} />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-medium text-[#F5F2EB]">
                            {product.name}{' '}
                            <span className="text-xs text-stone-400">({product.unit})</span>
                          </p>
                          <p className="text-xs text-stone-400">
                            {product.category || 'General'} •{' '}
                            <strong className="text-[#D4AF37]">₹{product.price}</strong>
                            {product.stockQty !== null && product.stockQty !== undefined
                              ? ` • Stock: ${product.stockQty} left`
                              : ' • Unlimited stock'}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleToggleStock(product._id)}
                          className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                            product.inStock
                              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
                              : 'border-red-500/30 bg-red-500/10 text-red-400'
                          }`}
                        >
                          {product.inStock ? 'In Stock' : 'Out of Stock'}
                        </button>
                        <button
                          type="button"
                          onClick={() => startEditProduct(product)}
                          className="rounded-full border border-white/15 px-3 py-1 text-xs text-stone-300 hover:border-[#D4AF37]/40"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteProduct(product._id)}
                          className="rounded-full p-1.5 text-red-400 hover:bg-red-500/10"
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
            noValidate
            onSubmit={handleAddRider}
            className="space-y-4 rounded-2xl border border-white/10 bg-[#141417] p-5 lg:col-span-5"
          >
            <div className="flex items-center gap-2 text-[#D4AF37]">
              <UserPlus className="h-5 w-5" />
              <h2 className="font-serif text-lg font-semibold text-[#F5F2EB]">
                Add Delivery Rider
              </h2>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-stone-300">Rider Name *</label>
              <input
                type="text"
                required
                placeholder="e.g. Suresh Kumar"
                value={riderForm.name}
                onChange={(e) => setRiderForm((f) => ({ ...f, name: e.target.value }))}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-stone-300">
                10-Digit Phone *
              </label>
              <input
                type="tel"
                required
                maxLength={10}
                placeholder="Rider mobile number"
                value={riderForm.phone}
                onChange={(e) => setRiderForm((f) => ({ ...f, phone: e.target.value }))}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-stone-300">
                Initial Password *
              </label>
              <input
                type="password"
                required
                minLength={6}
                placeholder="At least 6 characters"
                value={riderForm.password}
                onChange={(e) => setRiderForm((f) => ({ ...f, password: e.target.value }))}
                className={INPUT_CLASS}
              />
            </div>

            <button
              type="submit"
              className="w-full rounded-full bg-[#D4AF37] py-2.5 text-xs font-bold uppercase tracking-wider text-black transition hover:bg-[#E5C158]"
            >
              Create Delivery Account
            </button>
          </form>

          <div className="space-y-3 lg:col-span-7">
            <h2 className="font-serif text-lg font-semibold text-[#F5F2EB]">Your Delivery Fleet</h2>
            {deliveryMen.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/15 bg-[#141417] p-10 text-center text-sm text-stone-400">
                No delivery riders added yet.
              </div>
            ) : (
              deliveryMen.map((rider) => (
                <div
                  key={rider._id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-[#141417] p-4"
                >
                  <div>
                    <p className="font-semibold text-[#F5F2EB]">{rider.name}</p>
                    <p className="text-xs text-stone-400">
                      Phone:{' '}
                      <a href={`tel:${rider.phone}`} className="text-[#D4AF37] underline">
                        {rider.phone}
                      </a>
                    </p>
                  </div>

                  <div className="text-right">
                    <span
                      className={`inline-block rounded-full border px-3 py-0.5 text-xs font-semibold ${
                        rider.isAvailable
                          ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
                          : 'border-white/15 bg-white/5 text-stone-400'
                      }`}
                    >
                      {rider.isAvailable ? 'Available' : 'Offline'}
                    </span>
                    <p className="mt-1.5 text-xs font-semibold text-[#D4AF37]">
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
