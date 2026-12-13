// server/services/geo.js : every external lookup is cached in Mongo so Google is hit as rarely as possible
import { GeoCache } from "../models/Misc.js";
import { calcQuote, haversine } from "./fare.js";
const KEY = () => process.env.GOOGLE_MAPS_API_KEY, DAY = 86400, fx = (n, d) => Number(n).toFixed(d);
const cached = async (id, ttl, fn) => {
  const hit = await GeoCache.findById(id).lean();
  if (hit) return hit.value;
  const value = await fn();
  if (value) await GeoCache.updateOne({ _id: id }, { value, expiresAt: new Date(Date.now() + ttl * 1000) }, { upsert: true });
  return value;
};
const g = async (url, opts) => {
  if (!KEY()) throw new Error("GOOGLE_MAPS_API_KEY is not set");
  const r = await fetch(url, opts); if (!r.ok) throw new Error(`Google responded ${r.status}`); return r.json();
};

// Places Autocomplete (New): session token groups keystrokes + the final details call into ONE billed session
export const autocomplete = (q, session, bias) =>
  cached(`ac:${q.toLowerCase().trim()}:${bias ? fx(bias.lat, 1) + "," + fx(bias.lng, 1) : ""}`, DAY, async () => {
    const d = await g("https://places.googleapis.com/v1/places:autocomplete", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Goog-Api-Key": KEY(), "X-Goog-FieldMask": "suggestions.placePrediction.placeId,suggestions.placePrediction.text.text" },
      body: JSON.stringify({ input: q, sessionToken: session, includedRegionCodes: ["ng"], ...(bias && { locationBias: { circle: { center: { latitude: bias.lat, longitude: bias.lng }, radius: 30000 } } }) }),
    });
    return (d.suggestions || []).filter((s) => s.placePrediction).map((s) => ({ placeId: s.placePrediction.placeId, text: s.placePrediction.text.text }));
  });

// Minimal field mask = cheapest Place Details tier. Cached 30 days by placeId.
export const placeDetails = (id, session) =>
  cached(`pd:${id}`, 30 * DAY, async () => {
    const d = await g(`https://places.googleapis.com/v1/places/${id}?sessionToken=${session}`, { headers: { "X-Goog-Api-Key": KEY(), "X-Goog-FieldMask": "formattedAddress,location" } });
    return { address: d.formattedAddress, lat: d.location.latitude, lng: d.location.longitude };
  });

// Current-location prefill uses free Nominatim (1 call per user visit, cached, identifying User-Agent as required by their policy).
// Never use Nominatim for type-ahead search: its policy forbids it.
export const reverse = async (lat, lng) => {
  const v = await cached(`rv:${fx(lat, 4)},${fx(lng, 4)}`, 30 * DAY, async () => {
    const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&lat=${lat}&lon=${lng}`, { headers: { "User-Agent": process.env.NOMINATIM_UA || "eDrive/1.0 (admin@edrive.com)" } });
    const d = await r.json(); return { address: d.display_name || "" };
  });
  return { address: v.address, lat: +lat, lng: +lng };
};

// ONE Routes API call per unique pair (rounded to ~110 m), basic tier (TRAFFIC_UNAWARE), 3-field mask, cached 6h.
// Fallback when Google is unavailable: haversine x1.35 at 30 km/h, with no polyline.
export const getQuote = async (a, b) => {
  const route = await cached(`rt:${fx(a.lat, 3)},${fx(a.lng, 3)}:${fx(b.lat, 3)},${fx(b.lng, 3)}`, 6 * 3600, async () => {
    if (!KEY()) return null;
    try {
      const ll = (p) => ({ location: { latLng: { latitude: p.lat, longitude: p.lng } } });
      const d = await g("https://routes.googleapis.com/directions/v2:computeRoutes", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Goog-Api-Key": KEY(), "X-Goog-FieldMask": "routes.distanceMeters,routes.duration,routes.polyline.encodedPolyline" },
        body: JSON.stringify({ origin: ll(a), destination: ll(b), travelMode: "DRIVE", routingPreference: "TRAFFIC_UNAWARE" }),
      });
      const r = d.routes?.[0];
      return r && { distanceMeters: r.distanceMeters, durationSec: parseInt(r.duration), polyline: r.polyline.encodedPolyline };
    } catch { return null; }
  });
  const m = haversine(a, b) * 1.35;
  return calcQuote(route || { distanceMeters: m, durationSec: m / 8.33, polyline: null });
};