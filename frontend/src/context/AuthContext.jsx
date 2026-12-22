import { createContext, useContext, useEffect, useState } from 'react';
import api, { TOKEN_KEY } from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [accountDrawerOpen, setAccountDrawerOpen] = useState(false);
  const [accountDrawerTab, setAccountDrawerTab] = useState('orders');

  useEffect(() => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) {
      setLoading(false);
      return;
    }

    api
      .get('/auth/me')
      .then((res) => setUser(res.data.user))
      .catch(() => {
        localStorage.removeItem(TOKEN_KEY);
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  function openAccountDrawer(tab = 'orders') {
    setAccountDrawerTab(tab);
    setAccountDrawerOpen(true);
  }

  function closeAccountDrawer() {
    setAccountDrawerOpen(false);
  }

  async function login(phone, password) {
    const res = await api.post('/auth/login', { phone, password });
    localStorage.setItem(TOKEN_KEY, res.data.token);
    setUser(res.data.user);
    return res.data.user;
  }

  async function requestOtp(email) {
    const res = await api.post('/auth/request-otp', { email });
    return res.data;
  }

  async function verifyOtp(email, otp) {
    const res = await api.post('/auth/verify-otp', { email, otp });
    localStorage.setItem(TOKEN_KEY, res.data.token);
    setUser(res.data.user);
    return res.data.user;
  }

  async function updateEmail(email) {
    const res = await api.patch('/auth/email', { email });
    setUser(res.data.user);
    return res.data.user;
  }

  async function updateProfile(payload) {
    const res = await api.patch('/auth/profile', payload);
    setUser(res.data.user);
    return res.data;
  }

  async function requestPasswordResetOtp(email) {
    const res = await api.post('/auth/request-password-otp', { email });
    return res.data;
  }

  async function resetPasswordWithOtp(email, otp, newPassword) {
    const res = await api.post('/auth/reset-password', { email, otp, newPassword });
    return res.data;
  }

  async function requestMyPasswordOtp() {
    const res = await api.post('/auth/me/password-otp');
    return res.data;
  }

  async function changePassword(otp, newPassword) {
    const res = await api.patch('/auth/password', { otp, newPassword });
    return res.data;
  }

  async function deleteAccount(confirmation) {
    const res = await api.delete('/auth/me', { data: { confirmation } });
    localStorage.removeItem(TOKEN_KEY);
    setUser(null);
    setAccountDrawerOpen(false);
    return res.data;
  }

  async function register(payload) {
    const res = await api.post('/auth/register', payload);
    localStorage.setItem(TOKEN_KEY, res.data.token);
    setUser(res.data.user);
    return res.data.user;
  }

  function logout() {
    localStorage.removeItem(TOKEN_KEY);
    setUser(null);
    setAccountDrawerOpen(false);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        accountDrawerOpen,
        accountDrawerTab,
        setAccountDrawerTab,
        openAccountDrawer,
        closeAccountDrawer,
        login,
        requestOtp,
        verifyOtp,
        updateEmail,
        updateProfile,
        requestPasswordResetOtp,
        resetPasswordWithOtp,
        requestMyPasswordOtp,
        changePassword,
        deleteAccount,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}
