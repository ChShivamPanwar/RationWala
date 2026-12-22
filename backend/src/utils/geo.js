/**
 * Geospatial utilities for hyperlocal 10-20 km shop discovery and live delivery ETA.
 * Note: MongoDB GeoJSON stores coordinates in [longitude, latitude] order.
 */

export function parseCoords(rawLat, rawLng) {
  if (rawLat === undefined || rawLat === null || rawLat === '') return null;
  if (rawLng === undefined || rawLng === null || rawLng === '') return null;

  const lat = Number(rawLat);
  const lng = Number(rawLng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;

  return { lat, lng };
}

export function buildGeoPoint(lat, lng) {
  return {
    type: 'Point',
    coordinates: [lng, lat],
  };
}

export function extractLatLng(geoPoint) {
  if (!geoPoint || !Array.isArray(geoPoint.coordinates) || geoPoint.coordinates.length !== 2) {
    return null;
  }
  const [lng, lat] = geoPoint.coordinates;
  return parseCoords(lat, lng);
}

/**
 * Computes straight-line distance in kilometers between two GPS points
 * using the Haversine formula (Earth radius = 6371 km).
 */
export function haversineKm(lat1, lng1, lat2, lng2) {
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

/**
 * Estimates delivery arrival time in minutes assuming local town/mohalla speed
 * (~22 km/h average plus 2 minutes doorstep handoff buffer).
 */
export function estimateEtaMinutes(distanceKm, avgSpeedKmh = 22) {
  if (!Number.isFinite(distanceKm) || distanceKm < 0) return null;
  // Road factor 1.25 accounts for street turns vs straight-line distance
  const roadKm = distanceKm * 1.25;
  return Math.max(3, Math.ceil((roadKm / avgSpeedKmh) * 60 + 2));
}
