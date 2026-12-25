import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getErrorMessage } from '../api/client.js';
import { getHomePathForRole } from '../components/ProtectedRoute.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const INPUT_CLASS =
  'w-full rounded-xl border border-white/10 bg-[#1A1A1F] px-3.5 py-2.5 text-sm text-[#F5F2EB] placeholder:text-stone-500 focus:border-[#D4AF37] focus:outline-none';

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    phone: '',
    email: '',
    password: '',
    role: 'customer',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (form.name.trim().length < 2) {
      setError('Enter your full name (at least 2 characters).');
      return;
    }
    if (!/^[0-9]{10}$/.test(form.phone.trim())) {
      setError('Phone number must be 10 digits (e.g. 9876543210).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setError('Enter a valid email address (used for Email OTP login).');
      return;
    }
    if (form.password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setSubmitting(true);

    try {
      const createdUser = await register({
        ...form,
        name: form.name.trim(),
        phone: form.phone.trim(),
        email: form.email.trim().toLowerCase(),
      });
      navigate(getHomePathForRole(createdUser.role), { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, 'Registration failed'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto mt-8 max-w-md rounded-3xl border border-white/10 bg-[#141417] p-6 shadow-2xl animate-fade-up sm:p-7">
      <div className="mb-4 flex items-center gap-3">
        <img
          src="/logo.png"
          alt="RationWala"
          className="h-12 w-12 rounded-full object-cover shadow-lg ring-1 ring-[#D4AF37]/40"
        />
        <div>
          <p className="font-serif text-lg font-bold leading-none">
            <span className="rw-wordmark-ration text-[#F5F2EB]">Ration</span>
            <span className="text-[#F58220]">Wala</span>
          </p>
          <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#D4AF37]">
            Join RationWala
          </p>
        </div>
      </div>
      <h1 className="font-serif text-3xl font-semibold text-[#F5F2EB]">
        Create your account
      </h1>

      {error && (
        <div className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
          {error}
        </div>
      )}

      <form noValidate onSubmit={handleSubmit} className="mt-6 space-y-4">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-stone-300">Account Type</label>
          <div className="grid grid-cols-2 gap-2.5">
            {[
              { value: 'customer', label: 'Customer' },
              { value: 'shopkeeper', label: 'Shopkeeper' },
            ].map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setForm((f) => ({ ...f, role: option.value }))}
                className={`rounded-xl border px-3 py-2.5 text-xs font-semibold uppercase tracking-wider transition ${
                  form.role === option.value
                    ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-[#D4AF37]'
                    : 'border-white/10 bg-[#1A1A1F] text-stone-400 hover:border-white/25'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-stone-300">Full Name *</label>
          <input
            type="text"
            required
            placeholder="e.g. Priya Sharma"
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-stone-300">
            Phone Number *
          </label>
          <input
            type="tel"
            required
            maxLength={10}
            placeholder="10-digit mobile number"
            value={form.phone}
            onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-stone-300">
            Email Address * <span className="text-stone-500">(for login OTP)</span>
          </label>
          <input
            type="email"
            required
            placeholder="you@gmail.com"
            value={form.email}
            onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-stone-300">Password *</label>
          <input
            type="password"
            required
            minLength={6}
            placeholder="At least 6 characters"
            value={form.password}
            onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
            className={INPUT_CLASS}
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-full bg-[#D4AF37] py-3 text-xs font-bold uppercase tracking-wider text-black transition hover:bg-[#E5C158] disabled:opacity-60"
        >
          {submitting ? 'Creating account...' : 'Create Account'}
        </button>
      </form>

      <p className="mt-6 text-center text-xs text-stone-400">
        Already have an account?{' '}
        <Link to="/login" className="font-semibold text-[#D4AF37] hover:underline">
          Sign In
        </Link>
      </p>
    </div>
  );
}
