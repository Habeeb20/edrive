// client/src/context/DriverContext.jsx
// Online state, live requests and GPS live ABOVE the pages so switching tabs never resets them.
// Requests arrive by socket push AND by a 10 s REST poll, so a missed push, a reconnect or a server restart can never hide a ride.
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { api } from "../api.js";
import { getSocket } from "../socket.js";
import { useAuth } from "../App.jsx";

const Ctx = createContext(null);
export const useDriver = () => useContext(Ctx);

const WANT = "edrive_driver_online"; // the driver asked to be online (survives refresh and server restarts)
const POLL_MS = 10_000;

export default function DriverProvider({ children }) {
  const { user, setUser } = useAuth();
  const isDriver = user?.role === "driver";

  const [online, setOnline] = useState(false);
  const [connected, setConnected] = useState(false);
  const [requests, setRequests] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [error, setError] = useState("");
  const [diag, setDiag] = useState(null);

  const watchId = useRef(null), lastSent = useRef(0), lastPush = useRef(0), pos = useRef(null), activeRef = useRef(null);
  activeRef.current = activeId;

  /* ------------------------------- location -------------------------------- */
  const stopWatch = () => {
    if (watchId.current != null) navigator.geolocation.clearWatch(watchId.current);
    watchId.current = null;
  };
  const track = (p) => {
    pos.current = { lat: p.coords.latitude, lng: p.coords.longitude };
    if (Date.now() - lastSent.current < 5000) return; // at most one update per 5 s
    lastSent.current = Date.now();
    getSocket().emit("location:update", { ...pos.current, rideId: activeRef.current || undefined });
  };
  const startWatch = () => {
    if (watchId.current == null) watchId.current = navigator.geolocation.watchPosition(track, null, { enableHighAccuracy: true });
  };

  /** Tell the server we are online. Runs on click AND on every (re)connect, because the server forgets drivers when it restarts. */
  const announce = useCallback(() => {
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      pos.current = { lat: coords.latitude, lng: coords.longitude };
      getSocket().emit("driver:online", pos.current);
      startWatch();
    }, () => setError("Allow location access to go online"), { enableHighAccuracy: true, timeout: 15000 });
  }, []);

  /* ------------------------------ REST fallback ----------------------------- */
  const poll = useCallback(async () => {
    if (!localStorage.getItem(WANT) || !pos.current) return;
    const started = Date.now();
    try {
      const d = await api(`/drivers/nearby-rides?lat=${pos.current.lat}&lng=${pos.current.lng}`);
      setDiag(d);
      if (!d.registered && !d.blocked) announce(); // server lost us: register again
      // If a socket push arrived while this request was in flight, only add; otherwise the poll is authoritative.
      setRequests((cur) => (lastPush.current > started ? [...d.offers.filter((o) => !cur.some((c) => c._id === o._id)), ...cur] : d.offers));
    } catch (x) {
      setError(x.message);
    }
  }, [announce]);

  const goOnline = () => { setError(""); localStorage.setItem(WANT, "1"); announce(); };
  const goOffline = () => {
    localStorage.removeItem(WANT);
    getSocket().emit("driver:offline");
    stopWatch(); setOnline(false); setRequests([]); setDiag(null);
  };

  /* -------------------------------- sockets -------------------------------- */
  useEffect(() => {
    if (!isDriver) return;
    const s = getSocket();

    api("/rides/active")
      .then((d) => d.ride && ["assigned", "in_progress"].includes(d.ride.status) && setActiveId(d.ride._id))
      .catch(() => {});

    const onConnect = () => { setConnected(true); setError(""); if (localStorage.getItem(WANT)) announce(); };
    const onDisconnect = () => { setConnected(false); setOnline(false); };
    const onConnErr = (e) => { setConnected(false); setError(`Cannot reach the server (${e.message})`); };
    const onStatus = () => { setOnline(true); poll(); };
    const onFail = (e) => { setError(e.message); setOnline(false); localStorage.removeItem(WANT); stopWatch(); };
    const onForced = ({ reason }) => {
      setOnline(false); setRequests([]); localStorage.removeItem(WANT); stopWatch();
      setError(reason || "You have been set offline by admin");
      setUser((u) => ({ ...u, forcedOffline: true, offlineReason: reason }));
    };
    const onAllowed = () => { setError(""); setUser((u) => ({ ...u, forcedOffline: false, offlineReason: "" })); };
    const add = (r) => { lastPush.current = Date.now(); setRequests((x) => (x.some((y) => y._id === r._id) ? x : [r, ...x])); };
    const remove = ({ rideId }) => setRequests((x) => x.filter((y) => y._id !== rideId));
    const assigned = ({ rideId }) => { setActiveId(rideId); setRequests([]); };

    s.on("connect", onConnect); s.on("disconnect", onDisconnect); s.on("connect_error", onConnErr);
    s.on("driver:status", onStatus); s.on("driver:error", onFail);
    s.on("driver:forced_offline", onForced); s.on("driver:allowed", onAllowed);
    s.on("ride:request", add); s.on("ride:closed", remove); s.on("ride:cancelled", remove); s.on("ride:assigned", assigned);

    if (s.connected) onConnect();
    const timer = setInterval(poll, POLL_MS);

    return () => {
      clearInterval(timer);
      s.off("connect", onConnect); s.off("disconnect", onDisconnect); s.off("connect_error", onConnErr);
      s.off("driver:status", onStatus); s.off("driver:error", onFail);
      s.off("driver:forced_offline", onForced); s.off("driver:allowed", onAllowed);
      s.off("ride:request", add); s.off("ride:closed", remove); s.off("ride:cancelled", remove); s.off("ride:assigned", assigned);
      stopWatch();
    };
  }, [isDriver]);

  const markSent = (id, action) => setRequests((x) => x.map((y) => (y._id === id ? { ...y, sent: action } : y)));
  const removeRequest = (id) => setRequests((x) => x.filter((y) => y._id !== id));

  return (
    <Ctx.Provider value={{ online, connected, requests, activeId, setActiveId, error, setError, diag, refresh: poll, goOnline, goOffline, markSent, removeRequest }}>
      {children}
    </Ctx.Provider>
  );
}
