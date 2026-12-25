import { KeyRound, Mail } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getErrorMessage } from '../api/client.js';
import { getHomePathForRole } from '../components/ProtectedRoute.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const INPUT_CLASS =
  'w-full rounded-xl border border-white/10 bg-[#1A1A1F] px-3.5 py-2.5 text-sm text-[#F5F2EB] placeholder:text-stone-500 focus:border-[#D4AF37] focus:outline-none';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LoginPage() {
  const { login, requestOtp, verifyOtp, requestPasswordResetOtp, resetPasswordWithOtp } =
    useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState('otp'); // 'otp' | 'password' | 'reset'
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetOtp, setResetOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetOtpSent, setResetOtpSent] = useState(false);
  const [otpNotice, setOtpNotice] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSendOtp(e) {
    e.preventDefault();
    setError('');
    setOtpNotice('');

    const cleanEmail = email.trim().toLowerCase();
    if (!EMAIL_REGEX.test(cleanEmail)) {
      setError('Enter a valid email address (phone numbers are not accepted for Email OTP).');
      return;
    }

    setSubmitting(true);
    try {
      const data = await requestOtp(cleanEmail);
      setOtpSent(true);
      setOtpNotice(`${data.message}. Check your inbox (and spam folder).`);
    } catch (err) {
      setError(getErrorMessage(err, 'Could not send OTP'));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleVerifyOtp(e) {
    e.preventDefault();
    setError('');
    if (!/^[0-9]{6}$/.test(otp.trim())) {
      setError('Enter the 6-digit numeric OTP sent to your email.');
      return;
    }
    setSubmitting(true);

    try {
      const loggedInUser = await verifyOtp(email.trim().toLowerCase(), otp.trim());
      navigate(getHomePathForRole(loggedInUser.role), { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, 'Invalid OTP'));
    } finally {
      setSubmitting(false);
    }
  }

  async function handlePasswordLogin(e) {
    e.preventDefault();
    setError('');
    if (!/^[0-9]{10}$/.test(phone.trim())) {
      setError('Phone number must be 10 digits (without +91).');
      return;
    }
    if (!password) {
      setError('Enter your password.');
      return;
    }
    setSubmitting(true);

    try {
      const loggedInUser = await login(phone.trim(), password);
      navigate(getHomePathForRole(loggedInUser.role), { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, 'Login failed'));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSendResetOtp(e) {
    e.preventDefault();
    setError('');
    setOtpNotice('');

    const cleanEmail = resetEmail.trim().toLowerCase();
    if (!EMAIL_REGEX.test(cleanEmail)) {
      setError('Enter your registered email address to receive a password reset OTP.');
      return;
    }

    setSubmitting(true);
    try {
      const data = await requestPasswordResetOtp(cleanEmail);
      setResetOtpSent(true);
      setOtpNotice(`${data.message}. Fill the 6-digit OTP first to reset your password.`);
    } catch (err) {
      setError(getErrorMessage(err, 'Could not send reset OTP'));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResetPassword(e) {
    e.preventDefault();
    setError('');
    setOtpNotice('');
    if (!/^[0-9]{6}$/.test(resetOtp.trim())) {
      setError('Enter the 6-digit numeric Email OTP first.');
      return;
    }
    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }
    setSubmitting(true);

    try {
      const data = await resetPasswordWithOtp(
        resetEmail.trim().toLowerCase(),
        resetOtp,
        newPassword
      );
      setResetOtp('');
      setNewPassword('');
      setResetOtpSent(false);
      setMode('password');
      setOtpNotice(data.message || 'Password reset successfully. Sign in with your new password.');
    } catch (err) {
      setError(getErrorMessage(err, 'Could not reset password'));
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
            Member Access
          </p>
        </div>
      </div>
      <h1 className="font-serif text-3xl font-semibold text-[#F5F2EB]">Welcome back</h1>

      {/* Mode Switcher */}
      <div className="mt-5 grid grid-cols-2 gap-2 rounded-2xl border border-white/10 bg-[#0A0A0B] p-1">
        <button
          type="button"
          onClick={() => {
            setMode('otp');
            setError('');
            setOtpNotice('');
          }}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition ${
            mode === 'otp' ? 'bg-[#D4AF37] text-black' : 'text-stone-400 hover:text-white'
          }`}
        >
          <Mail className="h-3.5 w-3.5" />
          Email OTP
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('password');
            setError('');
            setOtpNotice('');
          }}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition ${
            mode === 'password' || mode === 'reset'
              ? 'bg-[#D4AF37] text-black'
              : 'text-stone-400 hover:text-white'
          }`}
        >
          <KeyRound className="h-3.5 w-3.5" />
          Password
        </button>
      </div>

      {error && (
        <div className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
          {error}
        </div>
      )}
      {otpNotice && (
        <div className="mt-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-300">
          {otpNotice}
        </div>
      )}

      {mode === 'otp' ? (
        !otpSent ? (
          <form noValidate onSubmit={handleSendOtp} className="mt-5 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-stone-300">
                Registered Email Address
              </label>
              <input
                type="email"
                required
                placeholder="you@gmail.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-full bg-[#D4AF37] py-3 text-xs font-bold uppercase tracking-wider text-black transition hover:bg-[#E5C158] disabled:opacity-60"
            >
              {submitting ? 'Sending OTP...' : 'Send Login OTP'}
            </button>
          </form>
        ) : (
          <form noValidate onSubmit={handleVerifyOtp} className="mt-5 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-stone-300">
                6-Digit OTP for {email}
              </label>
              <input
                type="text"
                required
                maxLength={6}
                placeholder="Enter 6-digit OTP"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-full bg-[#D4AF37] py-3 text-xs font-bold uppercase tracking-wider text-black transition hover:bg-[#E5C158] disabled:opacity-60"
            >
              {submitting ? 'Verifying...' : 'Verify OTP & Sign In'}
            </button>

            <div className="flex justify-between text-xs text-stone-400">
              <button
                type="button"
                onClick={() => {
                  setOtpSent(false);
                  setOtp('');
                  setOtpNotice('');
                }}
                className="hover:text-[#D4AF37]"
              >
                Change email
              </button>
              <button
                type="button"
                onClick={handleSendOtp}
                disabled={submitting}
                className="text-[#D4AF37] hover:underline"
              >
                Resend OTP
              </button>
            </div>
          </form>
        )
      ) : mode === 'password' ? (
        <form noValidate onSubmit={handlePasswordLogin} className="mt-5 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-stone-300">Phone Number</label>
            <input
              type="tel"
              required
              maxLength={10}
              placeholder="10-digit mobile number"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-xs font-medium text-stone-300">Password</label>
              <button
                type="button"
                onClick={() => {
                  setMode('reset');
                  setResetEmail(email || '');
                  setResetOtp('');
                  setNewPassword('');
                  setResetOtpSent(false);
                  setError('');
                  setOtpNotice('');
                }}
                className="text-xs font-medium text-[#D4AF37] hover:underline"
              >
                Forgot / Reset with OTP?
              </button>
            </div>
            <input
              type="password"
              required
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-full bg-[#D4AF37] py-3 text-xs font-bold uppercase tracking-wider text-black transition hover:bg-[#E5C158] disabled:opacity-60"
          >
            {submitting ? 'Signing in...' : 'Sign In with Password'}
          </button>
        </form>
      ) : !resetOtpSent ? (
        <form noValidate onSubmit={handleSendResetOtp} className="mt-5 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-stone-300">
              Registered Email Address
            </label>
            <input
              type="email"
              required
              placeholder="you@gmail.com"
              value={resetEmail}
              onChange={(e) => setResetEmail(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-full bg-[#D4AF37] py-3 text-xs font-bold uppercase tracking-wider text-black transition hover:bg-[#E5C158] disabled:opacity-60"
          >
            {submitting ? 'Sending OTP...' : 'Send Reset OTP'}
          </button>

          <button
            type="button"
            onClick={() => {
              setMode('password');
              setError('');
              setOtpNotice('');
            }}
            className="w-full text-center text-xs text-stone-400 hover:text-white"
          >
            Back to Password Sign In
          </button>
        </form>
      ) : (
        <form noValidate onSubmit={handleResetPassword} className="mt-5 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-stone-300">
              Step 1: Enter 6-Digit OTP sent to {resetEmail}
            </label>
            <input
              type="text"
              required
              maxLength={6}
              placeholder="Enter 6-digit OTP first"
              value={resetOtp}
              onChange={(e) => setResetOtp(e.target.value.replace(/\D/g, ''))}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-stone-300">
              Step 2: New Password (min 6 chars)
            </label>
            <input
              type="password"
              required
              minLength={6}
              disabled={resetOtp.trim().length !== 6}
              placeholder={
                resetOtp.trim().length === 6
                  ? 'Enter your new password'
                  : 'Fill 6-digit OTP above first'
              }
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className={`${INPUT_CLASS} disabled:cursor-not-allowed disabled:opacity-50`}
            />
          </div>

          <button
            type="submit"
            disabled={submitting || resetOtp.trim().length !== 6}
            className="w-full rounded-full bg-[#D4AF37] py-3 text-xs font-bold uppercase tracking-wider text-black transition hover:bg-[#E5C158] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? 'Resetting Password...' : 'Verify OTP & Reset Password'}
          </button>

          <div className="flex justify-between text-xs text-stone-400">
            <button
              type="button"
              onClick={() => {
                setResetOtpSent(false);
                setResetOtp('');
                setNewPassword('');
                setOtpNotice('');
              }}
              className="hover:text-[#D4AF37]"
            >
              Change email
            </button>
            <button
              type="button"
              onClick={handleSendResetOtp}
              disabled={submitting}
              className="text-[#D4AF37] hover:underline"
            >
              Resend OTP
            </button>
          </div>
        </form>
      )}

      <p className="mt-6 text-center text-xs text-stone-400">
        New to RationWala?{' '}
        <Link to="/register" className="font-semibold text-[#D4AF37] hover:underline">
          Create an account
        </Link>
      </p>
    </div>
  );
}
