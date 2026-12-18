




// // server/socket/index.js : real-time layer. REST is the source of truth; sockets deliver events, location, chat and call signalling.
// import { Server } from "socket.io";
// import jwt from "jsonwebtoken";
// import User from "../models/User.js";
// import Ride from "../models/Ride.js";
// import { Message } from "../models/Misc.js";
// import { haversine } from "../services/fare.js";
// import { notify } from "../services/notify.js";
// import { relayScheduleLocation } from "../services/scheduleTracking.js";
// import { PROFILE_FIELDS } from "../services/profileFields.js";

// let io;
// export const online = new Map(); // driverId -> { lat, lng, types, at }   (in memory, zero DB cost)
// const live = new Map();          // rideId   -> light cache for assigned / in_progress rides

// export const RADIUS_KM = Number(process.env.DISPATCH_RADIUS_KM) || 15;
// const radiusM = () => (Number(process.env.DISPATCH_RADIUS_KM) || 15) * 1000;
// const airportRadiusM = () => (Number(process.env.AIRPORT_DISPATCH_RADIUS_KM) || 40) * 1000; // airport runs may start further away
// const CLIENT_FIELDS = "firstName lastName phoneNumber profilePicture ratings livenessVerified";

// export const emitUser = (id, ev, data) => io?.to(`user:${id}`).emit(ev, data);
// export const emitRoom = (rideId, ev, data) => io?.to(`ride:${rideId}`).emit(ev, data);
// export const approvedTypes = (u) => (u.rideTypeRequest?.status === "approved" ? u.rideTypeRequest.approvedTypes || [] : []);

// /* ------------------------------ live ride cache ----------------------------- */
// export const cacheRide = (r) =>
//   live.set(String(r._id), {
//     client: String(r.client), driver: r.driver && String(r.driver), status: r.status,
//     pickup: r.pickupCoordinates, dest: r.destinationCoordinates, near: false, arrived: false,
//   });
// export const dropRide = (id) => live.delete(String(id));
// const activeRide = async (id) => {
//   if (live.has(String(id))) return live.get(String(id));
//   try {
//     const r = await Ride.findOne({ _id: id, status: { $in: ["assigned", "in_progress"] } }).lean();
//     if (!r) return null;
//     cacheRide(r);
//     return live.get(String(id));
//   } catch { return null; }
// };

// /* --------------------------------- dispatch --------------------------------- */
// const requestPayload = (ride, client, loc, driverId) => {
//   const mine = ride.driverInteractions.find((i) => String(i.driverId) === driverId);
//   return {
//     ...ride.toObject(),
//     driverInteractions: undefined,
//     sent: mine?.action, // "accepted" | "negotiated" if this driver already responded
//     client: { id: client._id, name: `${client.firstName} ${client.lastName}`, phone: client.phoneNumber, picture: client.profilePicture, rating: client.ratings, livenessVerified: client.livenessVerified },
//     pickupDistanceKm: +(haversine(loc, ride.pickupCoordinates) / 1000).toFixed(1),
//   };
// };

// /** Airport drivers may list bases (e.g. "Lagos", "Murtala"). No bases listed = any airport in range. */
// const baseMatches = (bases = [], airport) => {
//   if (!bases.length) return true;
//   const hay = `${airport?.name} ${airport?.stateLabel}`.toLowerCase();
//   return bases.some((b) => b.trim() && hay.includes(b.trim().toLowerCase()));
// };

// /** Why a driver may NOT see a ride (null = eligible). driver = { types, roles, bases, lat, lng } */
// const skipReason = (driver, ride) => {
//   if (!driver.types.includes(ride.rideOption)) return "type";
//   if (ride.serviceType === "airport") {
//     if (!driver.roles.includes("airport") || !baseMatches(driver.bases, ride.airport)) return "role";
//     return haversine(driver, ride.pickupCoordinates) > airportRadiusM() ? "far" : null;
//   }
//   return haversine(driver, ride.pickupCoordinates) > radiusM() ? "far" : null;
// };

// /**
//  * Single source of truth for "which open rides may this driver see?".
//  * Used by the live push AND by the REST fallback (GET /drivers/nearby-rides),
//  * and it reports WHY rides were skipped so the driver screen can explain it.
//  */
// export const findOpenRides = async (driverId, driver, loc) => {
//   const rides = await Ride.find({ status: { $in: ["pending", "negotiating"] }, createdAt: { $gt: new Date(Date.now() - 15 * 60000) } })
//     .sort("-createdAt").limit(30).populate("client", CLIENT_FIELDS);
//   const out = { total: rides.length, wrongType: 0, wrongRole: 0, tooFar: 0, offers: [] };
//   const who = { ...driver, ...loc };
//   for (const r of rides) {
//     if (!r.client) continue;
//     const mine = r.driverInteractions.find((i) => String(i.driverId) === driverId);
//     if (mine?.action === "rejected") { out.total--; continue; }
//     const why = skipReason(who, r);
//     if (why === "type") { out.wrongType++; continue; }
//     if (why === "role") { out.wrongRole++; continue; }
//     if (why === "far") { out.tooFar++; continue; }
//     out.offers.push(requestPayload(r, r.client, loc, driverId));
//   }
//   return out;
// };

// /** New ride: push to every ONLINE driver who is approved for the ride type and within range. */
// export const dispatchRide = (ride, client) => {
//   const room = `ride:${ride._id}`;
//   const stats = { online: online.size, typeMatch: 0, notified: 0 };
//   const airport = ride.serviceType === "airport";
//   io.in(`user:${client._id}`).socketsJoin(room);
//   for (const [id, d] of online) {
//     if (d.types.includes(ride.rideOption)) stats.typeMatch++;
//     if (skipReason(d, ride)) continue;
//     io.in(`user:${id}`).socketsJoin(room);
//     emitUser(id, "ride:request", requestPayload(ride, client, d, id));
//     notify(id, "ride_request", airport ? "New airport pickup request" : "New ride request", `${ride.pickupAddress} to ${ride.destinationAddress}`, { rideId: ride.id });
//     stats.notified++;
//   }
//   console.log(`[dispatch] ${ride.serviceType} ride ${ride._id} (${ride.rideOption}) ->`, stats);
//   return stats;
// };

// /** Client approved one driver: everyone else's request disappears; the room now holds only client + driver. */
// export const closeRequest = (rideId, driver, client) => {
//   const room = `ride:${rideId}`;
//   io.to(room).except([`user:${driver}`, `user:${client}`]).emit("ride:closed", { rideId, reason: "assigned" });
//   io.in(room).socketsLeave(room);
//   io.in(`user:${driver}`).socketsJoin(room);
//   io.in(`user:${client}`).socketsJoin(room);
// };

// /** Admin forced a driver offline (unpaid commission etc.). */
// export const forceOffline = (driverId, reason) => {
//   online.delete(String(driverId));
//   emitUser(driverId, "driver:forced_offline", { reason });
// };

// /* ---------------------------------- server ---------------------------------- */
// export const initSocket = (server, origins) => {
//   io = new Server(server, { cors: { origin: origins } });

//   io.use(async (s, next) => {
//     try {
//       const { id } = jwt.verify(s.handshake.auth.token, process.env.JWT_SECRET);
//       const u = await User.findOne({ _id: id, isDeleted: false }).select("role firstName");
//       if (!u) throw new Error("no user");
//       s.user = u;
//       next();
//     } catch { next(new Error("unauthorized")); }
//   });

//   io.on("connection", (s) => {
//     const u = s.user, uid = String(u._id);
//     // A failing handler must never crash the server
//     const safe = (fn) => async (...args) => { try { await fn(...args); } catch (e) { console.error(`[socket:${u.role}]`, e.message); } };

//     s.join(`user:${uid}`);
//     if (u.role === "admin") s.join("admins");

//     s.on("driver:online", safe(async ({ lat, lng } = {}) => {
//       if (u.role !== "driver" || !Number.isFinite(lat) || !Number.isFinite(lng)) return;
//       const d = await User.findById(uid).select("livenessVerified rideTypeRequest forcedOffline offlineReason driverRoles airportBase").lean();
//       if (d.forcedOffline) return s.emit("driver:error", { code: "FORCED_OFFLINE", message: d.offlineReason || "You have been set offline by admin" });
//       if (!d.livenessVerified) return s.emit("driver:error", { code: "LIVENESS_REQUIRED", message: "Complete the face liveness check first" });
//       const types = approvedTypes(d);
//       if (!types.length) return s.emit("driver:error", { code: "NOT_APPROVED", message: "Your ride types are awaiting admin approval" });

//       const me = { types, roles: d.driverRoles || [], bases: d.airportBase || [] };
//       online.set(uid, { lat, lng, ...me, at: Date.now() });
//       const found = await findOpenRides(uid, me, { lat, lng });   // rides that were booked before he came online
//       for (const offer of found.offers) { s.join(`ride:${offer._id}`); s.emit("ride:request", offer); }
//       s.emit("driver:status", { online: true, types, radiusKm: RADIUS_KM });
//     }));
//     s.on("driver:offline", () => online.delete(uid));

//     // Both parties stream location (~5 s). The server relays it to the peer and runs proximity alerts with haversine (no API cost).
//     s.on("location:update", safe(async ({ lat, lng, rideId } = {}) => {
//       if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
//       if (u.role === "driver" && online.has(uid)) Object.assign(online.get(uid), { lat, lng, at: Date.now() });
//       if (!rideId) return;
//       const r = await activeRide(rideId);
//       if (!r) return;
//       const isDriver = uid === r.driver;
//       const peer = isDriver ? r.client : uid === r.client ? r.driver : null;
//       if (!peer) return;
//       const here = { lat, lng };
//       const etaMin = isDriver && r.status === "assigned" ? Math.ceil(haversine(here, r.pickup) / 1000 / 0.5) : undefined; // 30 km/h estimate
//       emitUser(peer, "ride:peer_location", { rideId, lat, lng, by: u.role, etaMin });
//       if (!isDriver) return;
//       if (r.status === "assigned" && !r.near && haversine(here, r.pickup) < 200) {
//         r.near = true;
//         notify(r.client, "driver_near", "Your driver is here", "Your driver is at the pickup point.", { rideId });
//       }
//       if (r.status === "in_progress" && !r.arrived && haversine(here, r.dest) < 150) {
//         r.arrived = true;
//         [r.client, r.driver].forEach((id) => {
//           emitUser(id, "ride:arrived_destination", { rideId });
//           notify(id, "arrived", "You have arrived", "You are at the destination.", { rideId });
//         });
//       }
//     }));

//     s.on("chat:send", safe(async ({ rideId, text } = {}) => {
//       const r = await activeRide(rideId), t = String(text || "").trim().slice(0, 1000);
//       if (!r || !t || ![r.client, r.driver].includes(uid)) return;
//       const m = await Message.create({ ride: rideId, from: uid, text: t });
//       [r.client, r.driver].forEach((id) => emitUser(id, "chat:message", m));
//     }));

//     // WebRTC audio call: the server only relays signalling (offer / answer / ice / end / reject)
//     s.on("call:signal", safe(async ({ rideId, type, data } = {}) => {
//       const r = await activeRide(rideId);
//       if (!r || ![r.client, r.driver].includes(uid)) return;
//       emitUser(uid === r.client ? r.driver : r.client, "call:signal", { rideId, type, data });
//     }));

//     s.on("disconnect", safe(async () => {
//       if (u.role === "driver" && !(await io.in(`user:${uid}`).fetchSockets()).length) online.delete(uid);
//     }));
//   });
//   return io;
// };












// server/socket/index.js : real-time layer. REST is the source of truth; sockets deliver events, location, chat and call signalling.
import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import Ride from "../models/Ride.js";
import { Message } from "../models/Misc.js";
import { haversine } from "../services/fare.js";
import { notify } from "../services/notify.js";
import { relayScheduleLocation } from "../services/scheduleTracking.js";
import { PROFILE_FIELDS } from "../services/profileFields.js";

let io;
export const online = new Map(); // driverId -> { lat, lng, types, at }   (in memory, zero DB cost)
const live = new Map();          // rideId   -> light cache for assigned / in_progress rides

export const RADIUS_KM = Number(process.env.DISPATCH_RADIUS_KM) || 15;
const radiusM = () => (Number(process.env.DISPATCH_RADIUS_KM) || 15) * 1000;
const airportRadiusM = () => (Number(process.env.AIRPORT_DISPATCH_RADIUS_KM) || 40) * 1000; // airport runs may start further away
const CLIENT_FIELDS = PROFILE_FIELDS; // superset of: firstName lastName phoneNumber profilePicture ratings livenessVerified

export const emitUser = (id, ev, data) => io?.to(`user:${id}`).emit(ev, data);
// Everyone connected (a new or full scheduled ride updates every open browse page)
export const emitAll = (ev, data) => io?.emit(ev, data);
export const emitRoom = (rideId, ev, data) => io?.to(`ride:${rideId}`).emit(ev, data);
export const approvedTypes = (u) => (u.rideTypeRequest?.status === "approved" ? u.rideTypeRequest.approvedTypes || [] : []);

/* ------------------------------ live ride cache ----------------------------- */
export const cacheRide = (r) =>
  live.set(String(r._id), {
    client: String(r.client), driver: r.driver && String(r.driver), status: r.status,
    pickup: r.pickupCoordinates, dest: r.destinationCoordinates, near: false, arrived: false,
  });
export const dropRide = (id) => live.delete(String(id));
const activeRide = async (id) => {
  if (live.has(String(id))) return live.get(String(id));
  try {
    const r = await Ride.findOne({ _id: id, status: { $in: ["assigned", "in_progress"] } }).lean();
    if (!r) return null;
    cacheRide(r);
    return live.get(String(id));
  } catch { return null; }
};

/* --------------------------------- dispatch --------------------------------- */
const requestPayload = (ride, client, loc, driverId) => {
  const mine = ride.driverInteractions.find((i) => String(i.driverId) === driverId);
  return {
    ...ride.toObject(),
    driverInteractions: undefined,
    sent: mine?.action, // "accepted" | "negotiated" if this driver already responded
    client: {
      id: client._id, name: `${client.firstName} ${client.lastName}`, phone: client.phoneNumber, picture: client.profilePicture, rating: client.ratings, livenessVerified: client.livenessVerified,
      gender: client.gender, location: client.location, memberSince: client.createdAt, completedTrips: client.completedTrips, emailVerified: client.emailVerified,
    },
    pickupDistanceKm: +(haversine(loc, ride.pickupCoordinates) / 1000).toFixed(1),
  };
};

/** Airport drivers may list bases (e.g. "Lagos", "Murtala"). No bases listed = any airport in range. */
const baseMatches = (bases = [], airport) => {
  if (!bases.length) return true;
  const hay = `${airport?.name} ${airport?.stateLabel}`.toLowerCase();
  return bases.some((b) => b.trim() && hay.includes(b.trim().toLowerCase()));
};

/** Why a driver may NOT see a ride (null = eligible). driver = { types, roles, bases, lat, lng } */
const skipReason = (driver, ride) => {
  if (!driver.types.includes(ride.rideOption)) return "type";
  if (ride.serviceType === "airport") {
    if (!driver.roles.includes("airport") || !baseMatches(driver.bases, ride.airport)) return "role";
    return haversine(driver, ride.pickupCoordinates) > airportRadiusM() ? "far" : null;
  }
  return haversine(driver, ride.pickupCoordinates) > radiusM() ? "far" : null;
};

/**
 * Single source of truth for "which open rides may this driver see?".
 * Used by the live push AND by the REST fallback (GET /drivers/nearby-rides),
 * and it reports WHY rides were skipped so the driver screen can explain it.
 */
export const findOpenRides = async (driverId, driver, loc) => {
  const rides = await Ride.find({ status: { $in: ["pending", "negotiating"] }, createdAt: { $gt: new Date(Date.now() - 15 * 60000) } })
    .sort("-createdAt").limit(30).populate("client", CLIENT_FIELDS);
  const out = { total: rides.length, wrongType: 0, wrongRole: 0, tooFar: 0, offers: [] };
  const who = { ...driver, ...loc };
  for (const r of rides) {
    if (!r.client) continue;
    const mine = r.driverInteractions.find((i) => String(i.driverId) === driverId);
    if (mine?.action === "rejected") { out.total--; continue; }
    const why = skipReason(who, r);
    if (why === "type") { out.wrongType++; continue; }
    if (why === "role") { out.wrongRole++; continue; }
    if (why === "far") { out.tooFar++; continue; }
    out.offers.push(requestPayload(r, r.client, loc, driverId));
  }
  return out;
};

/** New ride: push to every ONLINE driver who is approved for the ride type and within range. */
export const dispatchRide = (ride, client) => {
  const room = `ride:${ride._id}`;
  const stats = { online: online.size, typeMatch: 0, notified: 0 };
  const airport = ride.serviceType === "airport";
  io.in(`user:${client._id}`).socketsJoin(room);
  for (const [id, d] of online) {
    if (d.types.includes(ride.rideOption)) stats.typeMatch++;
    if (skipReason(d, ride)) continue;
    io.in(`user:${id}`).socketsJoin(room);
    emitUser(id, "ride:request", requestPayload(ride, client, d, id));
    notify(id, "ride_request", airport ? "New airport pickup request" : "New ride request", `${ride.pickupAddress} to ${ride.destinationAddress}`, { rideId: ride.id });
    stats.notified++;
  }
  console.log(`[dispatch] ${ride.serviceType} ride ${ride._id} (${ride.rideOption}) ->`, stats);
  return stats;
};

/** Client approved one driver: everyone else's request disappears; the room now holds only client + driver. */
export const closeRequest = (rideId, driver, client) => {
  const room = `ride:${rideId}`;
  io.to(room).except([`user:${driver}`, `user:${client}`]).emit("ride:closed", { rideId, reason: "assigned" });
  io.in(room).socketsLeave(room);
  io.in(`user:${driver}`).socketsJoin(room);
  io.in(`user:${client}`).socketsJoin(room);
};

/** Admin forced a driver offline (unpaid commission etc.). */
export const forceOffline = (driverId, reason) => {
  online.delete(String(driverId));
  emitUser(driverId, "driver:forced_offline", { reason });
};

/* ---------------------------------- server ---------------------------------- */
export const initSocket = (server, origins) => {
  io = new Server(server, { cors: { origin: origins } });

  io.use(async (s, next) => {
    try {
      const { id } = jwt.verify(s.handshake.auth.token, process.env.JWT_SECRET);
      const u = await User.findOne({ _id: id, isDeleted: false }).select("role firstName");
      if (!u) throw new Error("no user");
      s.user = u;
      next();
    } catch { next(new Error("unauthorized")); }
  });

  io.on("connection", (s) => {
    const u = s.user, uid = String(u._id);
    // A failing handler must never crash the server
    const safe = (fn) => async (...args) => { try { await fn(...args); } catch (e) { console.error(`[socket:${u.role}]`, e.message); } };

    s.join(`user:${uid}`);
    if (u.role === "admin") s.join("admins");

    s.on("driver:online", safe(async ({ lat, lng } = {}) => {
      if (u.role !== "driver" || !Number.isFinite(lat) || !Number.isFinite(lng)) return;
      const d = await User.findById(uid).select("livenessVerified rideTypeRequest forcedOffline offlineReason driverRoles airportBase").lean();
      if (d.forcedOffline) return s.emit("driver:error", { code: "FORCED_OFFLINE", message: d.offlineReason || "You have been set offline by admin" });
      if (!d.livenessVerified) return s.emit("driver:error", { code: "LIVENESS_REQUIRED", message: "Complete the face liveness check first" });
      const types = approvedTypes(d);
      if (!types.length) return s.emit("driver:error", { code: "NOT_APPROVED", message: "Your ride types are awaiting admin approval" });

      const me = { types, roles: d.driverRoles || [], bases: d.airportBase || [] };
      online.set(uid, { lat, lng, ...me, at: Date.now() });
      const found = await findOpenRides(uid, me, { lat, lng });   // rides that were booked before he came online
      for (const offer of found.offers) { s.join(`ride:${offer._id}`); s.emit("ride:request", offer); }
      s.emit("driver:status", { online: true, types, radiusKm: RADIUS_KM });
    }));
    s.on("driver:offline", () => online.delete(uid));

    // Both parties stream location (~5 s). The server relays it to the peer and runs proximity alerts with haversine (no API cost).
    s.on("location:update", safe(async ({ lat, lng, rideId } = {}) => {
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
      if (u.role === "driver" && online.has(uid)) Object.assign(online.get(uid), { lat, lng, at: Date.now() });
      if (!rideId) return;
      const r = await activeRide(rideId);
      if (!r) return;
      const isDriver = uid === r.driver;
      const peer = isDriver ? r.client : uid === r.client ? r.driver : null;
      if (!peer) return;
      const here = { lat, lng };
      const etaMin = isDriver && r.status === "assigned" ? Math.ceil(haversine(here, r.pickup) / 1000 / 0.5) : undefined; // 30 km/h estimate
      emitUser(peer, "ride:peer_location", { rideId, lat, lng, by: u.role, etaMin });
      if (!isDriver) return;
      if (r.status === "assigned" && !r.near && haversine(here, r.pickup) < 200) {
        r.near = true;
        notify(r.client, "driver_near", "Your driver is here", "Your driver is at the pickup point.", { rideId });
      }
      if (r.status === "in_progress" && !r.arrived && haversine(here, r.dest) < 150) {
        r.arrived = true;
        [r.client, r.driver].forEach((id) => {
          emitUser(id, "ride:arrived_destination", { rideId });
          notify(id, "arrived", "You have arrived", "You are at the destination.", { rideId });
        });
      }
    }));

    s.on("chat:send", safe(async ({ rideId, text } = {}) => {
      const r = await activeRide(rideId), t = String(text || "").trim().slice(0, 1000);
      if (!r || !t || ![r.client, r.driver].includes(uid)) return;
      const m = await Message.create({ ride: rideId, from: uid, text: t });
      [r.client, r.driver].forEach((id) => emitUser(id, "chat:message", m));
    }));

    // WebRTC audio call: the server only relays signalling (offer / answer / ice / end / reject)
    s.on("call:signal", safe(async ({ rideId, type, data } = {}) => {
      const r = await activeRide(rideId);
      if (!r || ![r.client, r.driver].includes(uid)) return;
      emitUser(uid === r.client ? r.driver : r.client, "call:signal", { rideId, type, data });
    }));

    // Scheduled rides: the poster's phone streams its position; the server relays it to the accepted passengers
    s.on("schedule:location", safe((payload) => relayScheduleLocation(uid, payload)));

    s.on("disconnect", safe(async () => {
      if (u.role === "driver" && !(await io.in(`user:${uid}`).fetchSockets()).length) online.delete(uid);
    }));
  });
  return io;
};


