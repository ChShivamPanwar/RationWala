import { MapPin, Search, Store } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getErrorMessage } from '../api/client.js';

export default function HomePage() {
  const [shops, setShops] = useState([]);
  const [pincode, setPincode] = useState('');
  const [area, setArea] = useState('');
  const [openOnly, setOpenOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function fetchShops(params = {}) {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/shops', { params });
      setShops(res.data.shops);
    } catch (err) {
      setError(getErrorMessage(err, 'Could not load shops'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchShops();
  }, []);

  function handleSearch(e) {
    e.preventDefault();
    const params = {};
    if (pincode.trim()) params.pincode = pincode.trim();
    if (area.trim()) params.area = area.trim();
    if (openOnly) params.openOnly = 'true';
    fetchShops(params);
  }

  function handleReset() {
    setPincode('');
    setArea('');
    setOpenOnly(false);
    fetchShops();
  }

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <section className="rounded-2xl bg-gradient-to-r from-emerald-700 to-emerald-600 p-6 text-white shadow-sm">
        <h1 className="text-2xl font-bold sm:text-3xl">
          Your local shops, delivered on time by their own riders.
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-emerald-100">
          Order groceries, dairy, bakery, and daily ration directly from trusted neighborhood
          shopkeepers — with Cash on Delivery and doorstep OTP verification.
        </p>

        {/* Pincode & Area Search */}
        <form
          onSubmit={handleSearch}
          className="mt-5 grid gap-2 rounded-xl bg-white p-3 text-slate-800 sm:grid-cols-12"
        >
          <input
            type="text"
            maxLength={6}
            placeholder="Pincode (e.g. 302016)"
            value={pincode}
            onChange={(e) => setPincode(e.target.value)}
            className="rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none sm:col-span-3"
          />
          <input
            type="text"
            placeholder="Area / Mohalla (e.g. Shastri Nagar)"
            value={area}
            onChange={(e) => setArea(e.target.value)}
            className="rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none sm:col-span-4"
          />
          <label className="flex items-center gap-2 px-2 text-sm text-slate-700 sm:col-span-2">
            <input
              type="checkbox"
              checked={openOnly}
              onChange={(e) => setOpenOnly(e.target.checked)}
              className="h-4 w-4 accent-emerald-600"
            />
            Open only
          </label>
          <div className="flex gap-2 sm:col-span-3">
            <button
              type="submit"
              className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              <Search className="h-4 w-4" />
              Search
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-600 hover:bg-slate-50"
            >
              Reset
            </button>
          </div>
        </form>
      </section>

      {/* Shop Results */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">Nearby Local Shops</h2>
          <span className="text-xs text-slate-500">{shops.length} shop(s) found</span>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Loading shops...
          </div>
        ) : shops.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
            <Store className="mx-auto h-8 w-8 text-slate-400" />
            <p className="mt-2 font-medium text-slate-700">No shops found for this area yet</p>
            <p className="mt-1 text-sm text-slate-500">
              Try clearing filters, or register as a shopkeeper to list the first shop in your town!
            </p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {shops.map((shop) => (
              <Link
                key={shop._id}
                to={`/shops/${shop._id}`}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-emerald-300 hover:shadow"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                      {shop.category}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        shop.isOpen
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-red-100 text-red-700'
                      }`}
                    >
                      {shop.isOpen ? 'Open' : 'Closed'}
                    </span>
                  </div>

                  <h3 className="mt-3 text-lg font-bold text-slate-900">{shop.name}</h3>
                  <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                    <MapPin className="h-3.5 w-3.5 shrink-0" />
                    {shop.area}, {shop.pincode}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-600">
                  <span>
                    Delivery: {shop.deliveryFee > 0 ? `₹${shop.deliveryFee}` : 'Free'}
                  </span>
                  <span>Min Order: ₹{shop.minOrder || 0}</span>
                  <span className="font-semibold text-emerald-700">View Menu →</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
