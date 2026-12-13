// // client/src/components/RideMap.jsx : Leaflet + OpenStreetMap tiles = no per-map-load charge (Google is only used for address search + 1 route call)
// import { useEffect, useRef } from "react";
// import L from "leaflet";
// import "leaflet/dist/leaflet.css";

// export const decodePolyline = (str = "") => {
//   let i = 0, lat = 0, lng = 0; const pts = [];
//   while (i < str.length) {
//     for (const k of [0, 1]) { let b, s = 0, r = 0; do { b = str.charCodeAt(i++) - 63; r |= (b & 31) << s; s += 5; } while (b >= 32); const d = r & 1 ? ~(r >> 1) : r >> 1; k ? (lng += d) : (lat += d); }
//     pts.push([lat / 1e5, lng / 1e5]);
//   }
//   return pts;
// };
// const car = L.divIcon({ html: "<div style='font-size:26px'>🚗</div>", className: "", iconSize: [28, 28], iconAnchor: [14, 14] });

// export default function RideMap({ pickup, dest, path, driver, me, className = "h-72" }) {
//   const el = useRef(), map = useRef(), group = useRef(), fitted = useRef("");
//   useEffect(() => {
//     map.current = L.map(el.current, { zoomControl: false }).setView([6.5244, 3.3792], 12);
//     L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "© OpenStreetMap", maxZoom: 19 }).addTo(map.current);
//     group.current = L.layerGroup().addTo(map.current);
//     return () => map.current.remove();
//   }, []);
//   useEffect(() => {
//     const g = group.current; g.clearLayers(); const pts = [];
//     const dot = (p, c) => p?.lat && (L.circleMarker([p.lat, p.lng], { radius: 8, color: "#fff", weight: 3, fillColor: c, fillOpacity: 1 }).addTo(g), pts.push([p.lat, p.lng]));
//     if (path?.length) L.polyline(path, { color: "#2563eb", weight: 5 }).addTo(g);
//     else if (pickup?.lat && dest?.lat) L.polyline([[pickup.lat, pickup.lng], [dest.lat, dest.lng]], { color: "#2563eb", weight: 4, dashArray: "6" }).addTo(g);
//     dot(pickup, "#22c55e"); dot(dest, "#ef4444"); dot(me, "#2563eb");
//     if (driver?.lat) { L.marker([driver.lat, driver.lng], { icon: car }).addTo(g); pts.push([driver.lat, driver.lng]); }
//     const key = JSON.stringify([pickup, dest]);               // refit only when the route changes, not on every GPS tick
//     if (pts.length && fitted.current !== key) { map.current.fitBounds(pts, { padding: [40, 40], maxZoom: 16 }); fitted.current = key; }
//   }, [pickup, dest, path, driver, me]);
//   return <div ref={el} className={`${className} w-full overflow-hidden rounded-2xl`} />;
// }


// client/src/components/RideMap.jsx : Leaflet + OpenStreetMap tiles
import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

export const decodePolyline = (str = "") => {
  let i = 0, lat = 0, lng = 0; const pts = [];
  while (i < str.length) {
    for (const k of [0, 1]) { let b, s = 0, r = 0; do { b = str.charCodeAt(i++) - 63; r |= (b & 31) << s; s += 5; } while (b >= 32); const d = r & 1 ? ~(r >> 1) : r >> 1; k ? (lng += d) : (lat += d); }
    pts.push([lat / 1e5, lng / 1e5]);
  }
  return pts;
};

// Road geometry from OSRM (same OpenStreetMap data as the tiles).
// Swap this one function if you move to another routing provider.
async function fetchRoadRoute(pickup, dest, signal) {
  const url =
    `https://router.project-osrm.org/route/v1/driving/` +
    `${pickup.lng},${pickup.lat};${dest.lng},${dest.lat}` +
    `?overview=full&geometries=geojson`;
  const res = await fetch(url, { signal });
  const data = await res.json();
  const coords = data.routes?.[0]?.geometry?.coordinates;
  // GeoJSON is [lng, lat]; Leaflet wants [lat, lng]
  return coords ? coords.map(([lng, lat]) => [lat, lng]) : null;
}

const car = L.divIcon({ html: "<div style='font-size:26px'>🚗</div>", className: "", iconSize: [28, 28], iconAnchor: [14, 14] });

export default function RideMap({ pickup, dest, path, driver, me, className = "h-72" }) {
  const el = useRef(), map = useRef(), group = useRef(), fitted = useRef("");
  const [auto, setAuto] = useState(null);

  // If the parent didn't pass a road path, fetch one ourselves
  useEffect(() => {
    setAuto(null);
    if (path?.length || !pickup?.lat || !dest?.lat) return;
    const ctrl = new AbortController();
    fetchRoadRoute(pickup, dest, ctrl.signal).then(setAuto).catch(() => {});
    return () => ctrl.abort();
  }, [pickup?.lat, pickup?.lng, dest?.lat, dest?.lng, path?.length]);

  const road = path?.length ? path : auto;

  useEffect(() => {
    map.current = L.map(el.current, { zoomControl: false }).setView([6.5244, 3.3792], 12);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "© OpenStreetMap", maxZoom: 19 }).addTo(map.current);
    group.current = L.layerGroup().addTo(map.current);
    return () => map.current.remove();
  }, []);

  useEffect(() => {
    const g = group.current; g.clearLayers(); const pts = [];
    const dot = (p, c) => p?.lat && (L.circleMarker([p.lat, p.lng], { radius: 8, color: "#fff", weight: 3, fillColor: c, fillOpacity: 1 }).addTo(g), pts.push([p.lat, p.lng]));

    if (road?.length) L.polyline(road, { color: "#2563eb", weight: 5, lineJoin: "round" }).addTo(g);

    dot(pickup, "#22c55e"); dot(dest, "#ef4444"); dot(me, "#2563eb");
    if (driver?.lat) { L.marker([driver.lat, driver.lng], { icon: car }).addTo(g); pts.push([driver.lat, driver.lng]); }

    // Refit only when the route changes (or the road line arrives), not on every GPS tick
    const key = JSON.stringify([pickup, dest, !!road]);
    const bounds = road?.length ? [...pts, ...road] : pts;
    if (bounds.length && fitted.current !== key) {
      map.current.fitBounds(bounds, { padding: [40, 40], maxZoom: 16 });
      fitted.current = key;
    }
  }, [pickup, dest, road, driver, me]);

  return <div ref={el} className={`${className} w-full overflow-hidden rounded-2xl`} />;
}