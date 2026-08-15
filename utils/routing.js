const fetch = require("node-fetch");

/**
 * Fetches the fastest driving route between two coordinates using OSRM.
 * Returns { geometry: [[lng, lat], ...], distanceMeters, durationSeconds }.
 */
async function getFastestRoute(origin, destination) {
  const base = process.env.OSRM_BASE_URL || "https://router.project-osrm.org";
  const coords = `${origin.lng},${origin.lat};${destination.lng},${destination.lat}`;
  const url = `${base}/route/v1/driving/${coords}?overview=full&geometries=geojson`;

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`OSRM request failed with status ${response.status}`);
  }

  const data = await response.json();
  if (!data.routes || data.routes.length === 0) {
    throw new Error("No route found between the given points");
  }

  const best = data.routes[0];
  return {
    geometry: best.geometry.coordinates, // [[lng, lat], ...]
    distanceMeters: best.distance,
    durationSeconds: best.duration,
  };
}

/**
 * Haversine distance in meters between two lat/lng points.
 * Used server-side to detect when an ambulance is near a junction.
 */
function distanceMeters(a, b) {
  const R = 6371000;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return R * c;
}

module.exports = { getFastestRoute, distanceMeters };
