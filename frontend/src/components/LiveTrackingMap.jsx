import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Clock, MapPin, Navigation, Radio } from 'lucide-react';
import { useEffect, useRef } from 'react';

function extractGeoPoint(geo) {
  if (!geo) return null;
  if (Number.isFinite(geo.lat) && Number.isFinite(geo.lng)) {
    return { lat: geo.lat, lng: geo.lng };
  }
  if (Array.isArray(geo.coordinates) && geo.coordinates.length === 2) {
    const [lng, lat] = geo.coordinates;
    if (Number.isFinite(lat) && Number.isFinite(lng)) return { lat, lng };
  }
  return null;
}

function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 100) / 100;
}

function estimateEtaMinutes(distanceKm) {
  if (!Number.isFinite(distanceKm)) return null;
  return Math.max(3, Math.ceil(((distanceKm * 1.25) / 22) * 60 + 2));
}

function makeBadgeIcon(label, bgHex, borderHex, pulse = false) {
  return L.divIcon({
    className: 'rw-map-pin',
    html: `
      <div style="
        display:inline-flex;align-items:center;gap:4px;
        background:${bgHex};color:#0A0A0B;
        border:2px solid ${borderHex};
        border-radius:9999px;padding:3px 9px;
        font-size:11px;font-weight:700;white-space:nowrap;
        box-shadow:0 4px 14px rgba(0,0,0,0.45);
        ${pulse ? 'outline:4px solid rgba(212,175,55,0.35);' : ''}
      ">${label}</div>
    `,
    iconSize: [80, 26],
    iconAnchor: [40, 13],
  });
}

export default function LiveTrackingMap({
  shopLocation,
  customerLocation,
  riderLocation,
  liveDistanceKm,
  liveEtaMinutes,
  riderName = 'Delivery Partner',
  shopName = 'Local Shop',
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layersRef = useRef([]);

  const shopPos = extractGeoPoint(shopLocation);
  const customerPos = extractGeoPoint(customerLocation);
  const riderPos = extractGeoPoint(riderLocation);

  const activeOrigin = riderPos || shopPos;
  const computedDistanceKm =
    liveDistanceKm !== undefined && liveDistanceKm !== null
      ? liveDistanceKm
      : activeOrigin && customerPos
        ? haversineKm(activeOrigin.lat, activeOrigin.lng, customerPos.lat, customerPos.lng)
        : null;

  const computedEtaMinutes =
    liveEtaMinutes !== undefined && liveEtaMinutes !== null
      ? liveEtaMinutes
      : computedDistanceKm !== null
        ? estimateEtaMinutes(computedDistanceKm)
        : null;

  const hasAnyPoint = Boolean(shopPos || customerPos || riderPos);

  useEffect(() => {
    if (!hasAnyPoint || !containerRef.current) return;

    if (!mapRef.current) {
      const initial = riderPos || customerPos || shopPos;
      mapRef.current = L.map(containerRef.current, {
        center: [initial.lat, initial.lng],
        zoom: 14,
        zoomControl: true,
        attributionControl: true,
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap',
      }).addTo(mapRef.current);
    }

    const map = mapRef.current;

    // Clear previous markers & route lines
    layersRef.current.forEach((layer) => map.removeLayer(layer));
    layersRef.current = [];

    const boundsPoints = [];

    if (shopPos) {
      const marker = L.marker([shopPos.lat, shopPos.lng], {
        icon: makeBadgeIcon('Shop', '#F5F2EB', '#D4AF37'),
      })
        .bindPopup(`<strong>${shopName}</strong>`)
        .addTo(map);
      layersRef.current.push(marker);
      boundsPoints.push([shopPos.lat, shopPos.lng]);
    }

    if (customerPos) {
      const marker = L.marker([customerPos.lat, customerPos.lng], {
        icon: makeBadgeIcon('Drop', '#34D399', '#065F46'),
      })
        .bindPopup('<strong>Delivery Destination</strong>')
        .addTo(map);
      layersRef.current.push(marker);
      boundsPoints.push([customerPos.lat, customerPos.lng]);
    }

    if (riderPos) {
      const marker = L.marker([riderPos.lat, riderPos.lng], {
        icon: makeBadgeIcon('Rider Live', '#D4AF37', '#FFFFFF', true),
      })
        .bindPopup(`<strong>${riderName}</strong><br/>Live GPS active`)
        .addTo(map);
      layersRef.current.push(marker);
      boundsPoints.push([riderPos.lat, riderPos.lng]);
    }

    if (riderPos && customerPos) {
      const routeLine = L.polyline(
        [
          [riderPos.lat, riderPos.lng],
          [customerPos.lat, customerPos.lng],
        ],
        { color: '#D4AF37', weight: 3, dashArray: '6, 8', opacity: 0.9 }
      ).addTo(map);
      layersRef.current.push(routeLine);
    } else if (shopPos && customerPos) {
      const routeLine = L.polyline(
        [
          [shopPos.lat, shopPos.lng],
          [customerPos.lat, customerPos.lng],
        ],
        { color: '#94A3B8', weight: 2.5, dashArray: '4, 8', opacity: 0.7 }
      ).addTo(map);
      layersRef.current.push(routeLine);
    }

    if (boundsPoints.length >= 2) {
      map.fitBounds(boundsPoints, { padding: [36, 36], maxZoom: 16 });
    } else if (boundsPoints.length === 1) {
      map.setView(boundsPoints[0], 15);
    }

    const t1 = setTimeout(() => map.invalidateSize(), 120);
    const t2 = setTimeout(() => map.invalidateSize(), 520);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [
    hasAnyPoint,
    shopPos?.lat,
    shopPos?.lng,
    customerPos?.lat,
    customerPos?.lng,
    riderPos?.lat,
    riderPos?.lng,
    shopName,
    riderName,
  ]);

  useEffect(() => {
    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  if (!hasAnyPoint) {
    return (
      <div className="mt-4 rounded-2xl border border-dashed border-white/15 bg-[#0D0D10] p-4 text-xs text-stone-400">
        <p className="flex items-center gap-2 font-medium text-[#F5F2EB]">
          <MapPin className="h-4 w-4 text-[#D4AF37]" />
          Live Tracking Map
        </p>
        <p className="mt-1">
          Waiting for GPS coordinates from your delivery partner or shop to plot the live route and
          ETA.
        </p>
      </div>
    );
  }

  return (
    <div className="mt-4 overflow-hidden rounded-2xl border border-[#D4AF37]/30 bg-[#0D0D10]">
      {/* Live ETA & Distance Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#141418] px-4 py-2.5 text-xs">
        <div className="flex items-center gap-2">
          <Radio
            className={`h-3.5 w-3.5 ${
              riderPos ? 'animate-pulse text-emerald-400' : 'text-[#D4AF37]'
            }`}
          />
          <span className="font-semibold text-[#F5F2EB]">
            {riderPos ? `${riderName} is on the map` : 'Live Delivery Map'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {computedDistanceKm !== null && (
            <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[11px] text-stone-200">
              <Navigation className="h-3 w-3 text-[#D4AF37]" />
              {computedDistanceKm} km away
            </span>
          )}
          {computedEtaMinutes !== null && (
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
              <Clock className="h-3 w-3" />
              ETA ~{computedEtaMinutes} min
            </span>
          )}
        </div>
      </div>

      {/* Interactive Leaflet OpenStreetMap Canvas */}
      <div ref={containerRef} className="h-56 w-full z-0 sm:h-64" />

      {riderLocation?.updatedAt && (
        <div className="border-t border-white/10 bg-[#121216] px-4 py-1.5 text-[11px] text-stone-400">
          Live rider ping updated at {new Date(riderLocation.updatedAt).toLocaleTimeString()}
        </div>
      )}
    </div>
  );
}
