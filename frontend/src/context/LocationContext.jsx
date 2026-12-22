import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import api from '../api/client.js';
import { useAuth } from './AuthContext.jsx';
import { useSocket } from './SocketContext.jsx';

const LocationContext = createContext(null);

const COORDS_KEY = 'rw_last_coords';
const RADIUS_KEY = 'rw_radius_km';

function loadCachedCoords() {
  try {
    const raw = localStorage.getItem(COORDS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Number.isFinite(parsed?.lat) && Number.isFinite(parsed?.lng)) {
      return { lat: parsed.lat, lng: parsed.lng };
    }
  } catch {
    // ignore corrupted cache
  }
  return null;
}

function loadCachedRadius() {
  try {
    const val = Number(localStorage.getItem(RADIUS_KEY));
    if ([10, 15, 20].includes(val)) return val;
  } catch {
    // ignore
  }
  return 15;
}

export function LocationProvider({ children }) {
  const { user } = useAuth();
  const { socket } = useSocket();

  const [coords, setCoords] = useState(loadCachedCoords);
  const [radiusKm, setRadiusKmState] = useState(loadCachedRadius);
  const [status, setStatus] = useState(() => (loadCachedCoords() ? 'ready' : 'idle'));
  const [error, setError] = useState('');
  const [lastSyncedAt, setLastSyncedAt] = useState(null);

  const lastSyncRef = useRef({ key: '', time: 0 });

  function setRadiusKm(next) {
    const clamped = Math.min(20, Math.max(10, Number(next) || 15));
    setRadiusKmState(clamped);
    try {
      localStorage.setItem(RADIUS_KEY, String(clamped));
    } catch {
      // ignore
    }
  }

  const syncToServer = useCallback(
    async (lat, lng, options = {}) => {
      const { syncShop = false, force = false } = options;
      if (!user) return null;

      const key = `${user._id}:${lat.toFixed(4)},${lng.toFixed(4)}:${syncShop}`;
      const now = Date.now();
      if (!force && lastSyncRef.current.key === key && now - lastSyncRef.current.time < 10000) {
        return null;
      }
      lastSyncRef.current = { key, time: now };

      try {
        if (user.role === 'delivery' && socket?.connected) {
          socket.emit('rider:location', { lat, lng });
        }
        const res = await api.patch('/auth/location', { lat, lng, syncShop });
        setLastSyncedAt(new Date());
        return res.data;
      } catch {
        // Non-blocking background location sync
        return null;
      }
    },
    [user, socket]
  );

  const applyCoords = useCallback(
    (lat, lng, options = {}) => {
      const clean = { lat: Number(lat), lng: Number(lng) };
      if (!Number.isFinite(clean.lat) || !Number.isFinite(clean.lng)) return;

      setCoords(clean);
      setStatus('ready');
      setError('');
      try {
        localStorage.setItem(COORDS_KEY, JSON.stringify(clean));
      } catch {
        // ignore
      }
      syncToServer(clean.lat, clean.lng, options);
    },
    [syncToServer]
  );

  const refreshLocation = useCallback(
    (syncShop = false) => {
      return new Promise((resolve) => {
        if (typeof navigator === 'undefined' || !navigator.geolocation) {
          setStatus('unsupported');
          setError('Geolocation is not supported by this browser.');
          resolve(null);
          return;
        }

        setStatus('locating');
        setError('');
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            const { latitude, longitude } = pos.coords;
            applyCoords(latitude, longitude, { syncShop, force: true });
            resolve({ lat: latitude, lng: longitude });
          },
          (geoErr) => {
            setStatus('denied');
            if (geoErr.code === 1) {
              setError('Location permission denied. Enable GPS in your browser to see nearby shops.');
            } else {
              setError('Could not detect GPS location right now. You can retry anytime.');
            }
            resolve(null);
          },
          { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
        );
      });
    },
    [applyCoords]
  );

  // Auto-detect location once on mount if browser supports geolocation
  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        applyCoords(pos.coords.latitude, pos.coords.longitude);
      },
      () => {
        if (!loadCachedCoords()) {
          setStatus('denied');
        }
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 }
    );
  }, []);

  // Re-sync existing coordinates whenever a user logs in (any role)
  useEffect(() => {
    if (user && coords) {
      syncToServer(coords.lat, coords.lng, { force: true });
    }
  }, [user?._id]);

  // Continuous live GPS watch for delivery partners so customers see live moving map + ETA
  useEffect(() => {
    if (!user || user.role !== 'delivery') return;
    if (typeof navigator === 'undefined' || !navigator.geolocation) return;

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        setCoords({ lat: latitude, lng: longitude });
        setStatus('ready');
        setError('');
        try {
          localStorage.setItem(COORDS_KEY, JSON.stringify({ lat: latitude, lng: longitude }));
        } catch {
          // ignore
        }
        syncToServer(latitude, longitude);
      },
      () => {
        // Keep last known coordinates if watch temporarily drops
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [user?._id, user?.role, syncToServer]);

  function setManualCoords(lat, lng, syncShop = false) {
    applyCoords(lat, lng, { syncShop, force: true });
  }

  return (
    <LocationContext.Provider
      value={{
        coords,
        status,
        error,
        radiusKm,
        setRadiusKm,
        lastSyncedAt,
        refreshLocation,
        setManualCoords,
      }}
    >
      {children}
    </LocationContext.Provider>
  );
}

export function useLocation() {
  const ctx = useContext(LocationContext);
  if (!ctx) {
    throw new Error('useLocation must be used inside a LocationProvider');
  }
  return ctx;
}
