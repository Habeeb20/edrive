// server/services/airport.js : airport list + coordinates.
// Coordinates come from free OpenStreetMap (Nominatim) first, Google only as a fallback, and are cached for 90 days.
// A fixed list of ~70 places is looked up at most once each, which is allowed by Nominatim's policy (it is not search-as-you-type).
import { randomUUID } from "crypto";
import { GeoCache } from "../models/Misc.js";
import { autocomplete, placeDetails } from "./geo.js";
import { nigeriaAirportsByState, stateLabel } from "../data/airports.js";

const NINETY_DAYS = 90 * 86400;

export const listAirports = () =>
  Object.entries(nigeriaAirportsByState).flatMap(([state, names]) => names.map((name) => ({ state, stateLabel: stateLabel(state), name })));

export const findAirport = (state, name) => listAirports().find((a) => a.state === state && a.name === name);

const fromNominatim = async (q) => {
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=ng&q=${encodeURIComponent(q)}`, {
      headers: { "User-Agent": process.env.NOMINATIM_UA || "eDrive/1.0 (admin@edrive.com)" },
    });
    const [hit] = await r.json();
    return hit ? { lat: Number(hit.lat), lng: Number(hit.lon) } : null;
  } catch { return null; }
};

const fromGoogle = async (q) => {
  try {
    const session = randomUUID();
    const [first] = await autocomplete(q, session, null);
    if (!first) return null;
    const d = await placeDetails(first.placeId, session);
    return { lat: d.lat, lng: d.lng };
  } catch { return null; }
};

/** Validates the airport against the list, then returns { state, stateLabel, name, address, lat, lng }. */
export const airportLocation = async (state, name) => {
  const airport = findAirport(state, name);
  if (!airport) throw Object.assign(new Error("Unknown airport"), { status: 400 });

  const id = `ap:${state}:${name}`;
  const hit = await GeoCache.findById(id).lean();
  if (hit) return { ...airport, ...hit.value };

  const q = `${name}, ${airport.stateLabel}, Nigeria`;
  const loc = (await fromNominatim(q)) || (await fromGoogle(q));
  if (!loc) throw Object.assign(new Error("We could not locate this airport yet. Please try another."), { status: 404 });

  const value = { address: `${name}, ${airport.stateLabel}`, lat: loc.lat, lng: loc.lng };
  await GeoCache.updateOne({ _id: id }, { value, expiresAt: new Date(Date.now() + NINETY_DAYS * 1000) }, { upsert: true });
  return { ...airport, ...value };
};