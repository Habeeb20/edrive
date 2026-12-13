// // server/routes/geo.js
// import { Router } from "express";
// import { protect } from "../middleware/index.js";
// import { autocomplete, placeDetails, reverse, getQuote } from "../services/geo.js";
// const r = Router(); r.use(protect);
// const wrap = (fn) => async (req, res) => { try { res.json(await fn(req)); } catch (e) { res.status(e.status || 400).json({ message: e.message }); } };
// const pt = (p) => ({ lat: +p?.lat, lng: +p?.lng });
// r.get("/autocomplete", wrap(async ({ query: q }) => {
//   if (!q.q || q.q.trim().length < 3) return { suggestions: [] };          // never search on 1-2 characters
//   return { suggestions: await autocomplete(q.q, q.session, q.lat ? pt(q) : null) };
// }));
// r.get("/place/:id", wrap(({ params, query }) => placeDetails(params.id, query.session)));
// r.get("/reverse", wrap(({ query }) => reverse(query.lat, query.lng)));
// r.post("/quote", wrap(({ body }) => {
//   const a = pt(body.pickup), b = pt(body.destination);
//   if (![a.lat, a.lng, b.lat, b.lng].every(Number.isFinite)) throw new Error("pickup and destination coordinates are required");
//   return getQuote(a, b);
// }));
// export default r;

// server/routes/geo.js
import { Router } from "express";
import { protect } from "../middleware/index.js";
import { autocomplete, placeDetails, reverse, getQuote } from "../services/geo.js";
import { listAirports, airportLocation } from "../services/airport.js";

const router = Router();
router.use(protect);

const wrap = (fn) => async (req, res) => {
  try { res.json(await fn(req)); } catch (e) { res.status(e.status || 400).json({ message: e.message }); }
};
const point = (p) => ({ lat: Number(p?.lat), lng: Number(p?.lng) });

router.get("/autocomplete", wrap(async ({ query: q }) => {
  if (!q.q || q.q.trim().length < 3) return { suggestions: [] }; // never search on 1-2 characters
  return { suggestions: await autocomplete(q.q, q.session, q.lat ? point(q) : null) };
}));
router.get("/place/:id", wrap(({ params, query }) => placeDetails(params.id, query.session)));
router.get("/reverse", wrap(({ query }) => reverse(query.lat, query.lng)));

router.post("/quote", wrap(({ body }) => {
  const a = point(body.pickup), b = point(body.destination);
  if (![a.lat, a.lng, b.lat, b.lng].every(Number.isFinite)) throw new Error("pickup and destination coordinates are required");
  return getQuote(a, b);
}));

/** Airport pickup: the list is local data (free). Coordinates are resolved once per airport and cached. */
router.get("/airports", wrap(() => ({ airports: listAirports() })));
router.get("/airport", wrap(({ query }) => airportLocation(query.state, query.name)));

export default router;