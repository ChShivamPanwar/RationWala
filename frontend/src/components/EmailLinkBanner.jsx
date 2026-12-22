import { Mail, X } from 'lucide-react';
import { useState } from 'react';
import { getErrorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function EmailLinkBanner() {
  const { user, updateEmail, openAccountDrawer } = useAuth();
  const [email, setEmail] = useState('');
  const [dismissed, setDismissed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [savedMsg, setSavedMsg] = useState('');

  if (!user || user.email || dismissed) return null;

  async function handleSave(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await updateEmail(email);
      setSavedMsg('Email linked! You can now sign in with Email OTP.');
    } catch (err) {
      setError(getErrorMessage(err, 'Could not save email'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mb-6 rounded-2xl border border-[#D4AF37]/30 bg-[#D4AF37]/10 p-3.5 text-xs text-[#F5F2EB]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Mail className="h-4 w-4 shrink-0 text-[#D4AF37]" />
          <span>
            <strong>Link your email</strong> to receive real login OTPs on this account:
          </span>
        </div>

        <form onSubmit={handleSave} className="flex flex-1 flex-wrap items-center gap-2 sm:justify-end">
          <input
            type="email"
            required
            placeholder="you@gmail.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="min-w-[180px] flex-1 rounded-full border border-white/15 bg-[#141417] px-3 py-1.5 text-xs text-[#F5F2EB] placeholder:text-stone-500 focus:border-[#D4AF37] focus:outline-none sm:max-w-xs"
          />
          <button
            type="submit"
            disabled={saving}
            className="rounded-full bg-[#D4AF37] px-3.5 py-1.5 text-xs font-bold text-black hover:bg-[#E5C158] disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Link Email'}
          </button>
          <button
            type="button"
            onClick={() => openAccountDrawer('profile')}
            className="rounded-full border border-[#D4AF37]/40 px-3 py-1.5 text-xs font-semibold text-[#D4AF37] hover:bg-[#D4AF37]/15"
          >
            Profile
          </button>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="Dismiss"
            className="rounded-full p-1 text-stone-400 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </form>
      </div>
      {error && <p className="mt-2 text-red-300">{error}</p>}
      {savedMsg && <p className="mt-2 text-emerald-300">{savedMsg}</p>}
    </div>
  );
}
