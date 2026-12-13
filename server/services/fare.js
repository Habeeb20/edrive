// server/services/fare.js : the "calculate fare" file. ₦400 per km.
export const RATE_PER_KM = 400;
export const haversine = (a, b) => { // metres, free, no API
  const R = 6371000, t = (x) => (x * Math.PI) / 180, dLat = t(b.lat - a.lat), dLng = t(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(t(a.lat)) * Math.cos(t(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};
// Preferred price may differ from the fare by at most 30% either way
export const priceBounds = (fare) => ({ min: Math.ceil(fare * 0.7), max: Math.floor(fare * 1.3) });
export const calcQuote = ({ distanceMeters, durationSec, polyline }) => {
  const distanceKm = +(distanceMeters / 1000).toFixed(2);
  const fare = Math.round((distanceKm * RATE_PER_KM) / 10) * 10;
  return { distanceKm, durationMin: Math.max(1, Math.round(durationSec / 60)), ratePerKm: RATE_PER_KM, fare, ...priceBounds(fare), polyline };
};