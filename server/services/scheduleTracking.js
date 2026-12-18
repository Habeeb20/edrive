// server/services/scheduleTracking.js : live position of the poster, shared with the accepted passengers
import { Schedule, ScheduleInterest } from "../models/Schedule.js";
import { haversine } from "./fare.js";
import { emitUser } from "../socket/index.js";
import { notify } from "./notify.js";

const live = new Map(); // scheduleId -> { owner, riders[], dest, arrived }

export const trackSchedule = (schedule, riderIds) =>
  live.set(String(schedule._id), {
    owner: String(schedule.owner), riders: riderIds.map(String),
    dest: { lat: schedule.destination.lat, lng: schedule.destination.lng }, arrived: false,
  });
export const untrackSchedule = (id) => live.delete(String(id));

/** Called from the socket "schedule:location" event (the poster's app sends it about every 5 seconds). */
export const relayScheduleLocation = async (uid, { scheduleId, lat, lng } = {}) => {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

  let t = live.get(String(scheduleId));
  if (!t) { // the server restarted mid-trip: rebuild from the database
    const s = await Schedule.findOne({ _id: scheduleId, status: "in_progress" }).lean();
    if (!s) return;
    trackSchedule(s, await ScheduleInterest.find({ schedule: s._id, status: "accepted" }).distinct("passenger"));
    t = live.get(String(s._id));
  }
  if (t.owner !== uid) return; // only the poster can move the pin

  const metres = haversine({ lat, lng }, t.dest);
  const etaMin = Math.ceil(metres / 1000 / 0.5); // 30 km/h estimate, free of any API
  t.riders.forEach((id) => emitUser(id, "schedule:position", { scheduleId, lat, lng, etaMin }));

  if (!t.arrived && metres < 150) {
    t.arrived = true;
    [t.owner, ...t.riders].forEach((id) => {
      emitUser(id, "schedule:arrived", { scheduleId });
      notify(id, "schedule", "You have arrived", "The scheduled ride reached its destination.", { scheduleId });
    });
  }
};