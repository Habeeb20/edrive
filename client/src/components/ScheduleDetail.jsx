// client/src/components/ScheduleDetail.jsx : one scheduled ride.
//   Everyone: route, price, seats, poster profile.   Passenger: send interest, chat, follow the trip live.
//   Poster:   accept / decline (never more than the seats declared), chat, start, complete, cancel, confirm payments.
import { useEffect, useRef, useState } from "react";
import { MessageSquare, Send, X } from "lucide-react";
import { api } from "../api.js";
import { getSocket } from "../socket.js";
import { useAuth } from "../App.jsx";
import { Err, Field } from "./ui.jsx";
import PartyCard from "./PartyCard.jsx";
import RideMap, { decodePolyline } from "./RideMap.jsx";
import { InterestStatus, ScheduleStatus, SeatMeter, fmtTime, fmtWhen, naira } from "./scheduleUi.jsx";

/* ------------------- private chat with ONE interested person ------------------- */
function Thread({ scheduleId, interestId, meId }) {
  const [msgs, setMsgs] = useState([]);
  const [text, setText] = useState("");
  const [err, setErr] = useState("");
  const box = useRef();

  useEffect(() => {
    api(`/schedules/${scheduleId}/interests/${interestId}/messages`).then((d) => setMsgs(d.messages)).catch((x) => setErr(x.message));
    const s = getSocket();
    const on = (m) => String(m.interest) === String(interestId) && setMsgs((x) => (x.some((y) => y._id === m._id) ? x : [...x, m]));
    s.on("schedule:message", on);
    return () => s.off("schedule:message", on);
  }, [interestId]);
  useEffect(() => { box.current?.scrollTo(0, box.current.scrollHeight); }, [msgs]);

  const send = async (e) => {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    setText("");
    try { await api(`/schedules/${scheduleId}/interests/${interestId}/messages`, { method: "POST", body: { text: t } }); } catch (x) { setErr(x.message); }
  };

  return (
    <div className="mt-3 rounded-xl border border-slate-100 p-3">
      <Err msg={err} />
      <div ref={box} className="mb-2 h-36 space-y-1.5 overflow-auto rounded-lg bg-slate-50 p-3">
        {!msgs.length && <p className="text-center text-xs text-slate-400">No messages yet. Say hello.</p>}
        {msgs.map((m) => <p key={m._id} className={`max-w-[80%] rounded-xl px-3 py-1.5 text-sm ${String(m.from) === String(meId) ? "ml-auto bg-brand-600 text-white" : "bg-white"}`}>{m.text}</p>)}
      </div>
      <form onSubmit={send} className="flex gap-2">
        <input className="input" value={text} maxLength={1000} onChange={(e) => setText(e.target.value)} placeholder="Message" />
        <button className="btn" aria-label="Send"><Send size={16} /></button>
      </form>
    </div>
  );
}

/* ---------------------------------- dialog ---------------------------------- */
export default function ScheduleDetail({ scheduleId, onClose, onChanged }) {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [pos, setPos] = useState(null);            // the poster's live position
  const [arrived, setArrived] = useState(false);
  const [openChat, setOpenChat] = useState(null);  // interest id whose chat is open
  const [declining, setDeclining] = useState(null); // { id, reason }
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [form, setForm] = useState({ seats: 1, message: "", paymentMethod: "cash" });
  const lastSent = useRef(0);

  const load = () => api(`/schedules/${scheduleId}`).then(setData).catch((x) => setErr(x.message));
  useEffect(() => {
    load();
    const s = getSocket();
    const refresh = (e) => { if ((e.scheduleId || e.id) === scheduleId) { load(); onChanged?.(); } };
    const where = (e) => e.scheduleId === scheduleId && setPos({ lat: e.lat, lng: e.lng, eta: e.etaMin });
    const here = (e) => e.scheduleId === scheduleId && setArrived(true);
    const esc = (e) => e.key === "Escape" && onClose();
    ["schedule:interest", "schedule:updated", "schedule:changed"].forEach((ev) => s.on(ev, refresh));
    s.on("schedule:position", where); s.on("schedule:arrived", here); window.addEventListener("keydown", esc);
    return () => {
      ["schedule:interest", "schedule:updated", "schedule:changed"].forEach((ev) => s.off(ev, refresh));
      s.off("schedule:position", where); s.off("schedule:arrived", here); window.removeEventListener("keydown", esc);
    };
  }, [scheduleId]);

  const s = data?.schedule, role = data?.role, isOwner = role === "owner";
  // While the trip runs, the poster's phone shares its position (every ~5 s) with the accepted passengers
  useEffect(() => {
    if (!isOwner || s?.status !== "in_progress") return;
    const id = navigator.geolocation.watchPosition((p) => {
      const here = { lat: p.coords.latitude, lng: p.coords.longitude };
      setPos(here);
      if (Date.now() - lastSent.current > 5000) { lastSent.current = Date.now(); getSocket().emit("schedule:location", { scheduleId, ...here }); }
    }, null, { enableHighAccuracy: true });
    return () => navigator.geolocation.clearWatch(id);
  }, [isOwner, s?.status]);

  const act = async (path, body = {}) => {
    setBusy(true); setErr("");
    try { await api(`/schedules/${scheduleId}/${path}`, { method: "POST", body }); await load(); onChanged?.(); } catch (x) { setErr(x.message); }
    setBusy(false);
  };

  const mine = data?.myInterest;
  const interests = data?.interests || [];
  const acceptedCount = interests.filter((i) => i.status === "accepted").length;
  const canJoin = !isOwner && s?.status === "open" && s.seatsLeft > 0 && !mine;
  const upcoming = s && ["open", "occupied"].includes(s.status);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4" onClick={onClose} role="dialog" aria-modal="true" aria-label="Scheduled ride">
      <div className="max-h-[94vh] w-full max-w-3xl overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-6" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-xl font-extrabold text-slate-900">{s ? `To ${s.destination.address.split(",")[0]}` : "Scheduled ride"}</h2>
            {s && <p className="text-sm text-slate-500">{fmtWhen(s.departAt)}</p>}
          </div>
          <div className="flex items-center gap-2">{s && <ScheduleStatus status={s.status} />}<button onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"><X size={18} /></button></div>
        </div>
        <Err msg={err} />
        {!s && !err && <div className="h-72 animate-pulse rounded-2xl bg-slate-100" />}

        {s && (
          <div className="space-y-5">
            {arrived && <div className="rounded-xl bg-brand-600 p-3 text-center font-bold text-white">You have arrived at the destination</div>}
            <RideMap className="h-56" pickup={s.origin} dest={s.destination} path={s.polyline ? decodePolyline(s.polyline) : null} driver={!isOwner ? pos : null} me={isOwner ? pos : null} />
            {pos?.eta != null && !isOwner && s.status === "in_progress" && <p className="text-center text-sm font-semibold text-slate-600">About {pos.eta} min to the destination</p>}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2 text-sm">
                <p className="flex gap-2"><span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-brand-600" /><span><b className="block text-slate-500">Leaving from</b>{s.origin.address}</span></p>
                <p className="flex gap-2"><span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-red-500" /><span><b className="block text-slate-500">Going to</b>{s.destination.address}</span></p>
                <p className="text-slate-500">{s.distanceKm} km · about {s.durationMin} min · arrives around {fmtTime(new Date(s.departAt).getTime() + s.durationMin * 60000)}</p>
                {s.vehicle && <p><b className="text-slate-500">Vehicle: </b>{s.vehicle}</p>}
                {s.note && <p className="rounded-xl bg-slate-50 p-3 text-slate-600">{s.note}</p>}
              </div>
              <div className="space-y-3 rounded-2xl bg-brand-50/70 p-4">
                <p className="text-3xl font-extrabold text-brand-700">{naira(s.pricePerSeat)}<span className="text-sm font-semibold text-slate-400"> per passenger</span></p>
                <SeatMeter total={s.seatsTotal} left={s.seatsLeft} />
                {s.status === "occupied" && <p className="rounded-lg bg-violet-50 p-2 text-sm font-semibold text-violet-700">Occupied: every seat is taken, so no new requests.</p>}
              </div>
            </div>

            {!isOwner && <div><p className="mb-2 text-xs font-bold uppercase tracking-wide text-brand-700">Posted by</p><PartyCard person={s.owner} role="owner" /></div>}

            {/* ============================ passenger side ============================ */}
            {!isOwner && mine && (
              <section className="rounded-2xl border border-slate-100 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-bold">Your request: {mine.seats} seat{mine.seats > 1 ? "s" : ""} · {naira(mine.amount)} ({mine.paymentMethod})</p><InterestStatus status={mine.status} />
                </div>
                {mine.status === "declined" && mine.declineReason && <p className="mt-2 text-sm text-rose-600">{mine.declineReason}</p>}
                {mine.status === "accepted" && <p className="mt-2 rounded-lg bg-brand-50 p-3 text-sm text-brand-800">You have a seat. {s.owner.phoneNumber && <>Call <a className="font-bold" href={`tel:${s.owner.phoneNumber}`}>{s.owner.phoneNumber}</a>. </>}{mine.paymentStatus === "paid" ? "Payment confirmed." : `Pay ${naira(mine.amount)} to the driver.`}</p>}
                {["pending", "accepted"].includes(mine.status) && (
                  <>
                    <button className="btn-ghost mt-3 !py-1.5" onClick={() => setOpenChat(openChat === mine._id ? null : mine._id)}><MessageSquare size={14} />Chat with {s.owner.firstName}</button>
                    {upcoming && <button className="btn-ghost ml-2 mt-3 !border-red-200 !py-1.5 !text-red-600" disabled={busy} onClick={() => act(`interests/${mine._id}/withdraw`)}>{mine.status === "accepted" ? "Cancel my seat" : "Withdraw request"}</button>}
                    {openChat === mine._id && <Thread scheduleId={scheduleId} interestId={mine._id} meId={user._id} />}
                  </>
                )}
              </section>
            )}

            {canJoin && (
              <section className="rounded-2xl border border-brand-200 p-4">
                <h3 className="mb-3 font-extrabold">Interested? Ask for a seat</h3>
                {!user.livenessVerified ? (
                  <p className="rounded-xl bg-brand-50 p-4 text-sm">Complete the face check in <a href="/dashboard?tab=profile" className="font-bold text-brand-700">Profile</a> first.</p>
                ) : (
                  <form onSubmit={(e) => { e.preventDefault(); act("interest", form); }}>
                    <div className="grid grid-cols-2 gap-3">
                      <Field label="Seats you need"><select className="input" value={form.seats} onChange={(e) => setForm({ ...form, seats: Number(e.target.value) })}>{Array.from({ length: s.seatsLeft }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}</select></Field>
                      <Field label="You will pay by"><select className="input" value={form.paymentMethod} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}><option value="cash">Cash</option><option value="transfer">Bank transfer</option></select></Field>
                    </div>
                    <Field label="Message to the driver (optional)"><textarea className="input" rows={2} maxLength={300} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} placeholder="Where exactly can you be picked up?" /></Field>
                    <button className="btn w-full" disabled={busy}>Send interest · {naira(form.seats * s.pricePerSeat)}</button>
                  </form>
                )}
              </section>
            )}

            {/* ============================== poster side ============================== */}
            {isOwner && (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  {upcoming && <button className="btn !py-2" disabled={busy || !acceptedCount} onClick={() => act("start")}>Start trip</button>}
                  {s.status === "in_progress" && <button className="btn !py-2" disabled={busy} onClick={() => act("complete")}>Complete trip</button>}
                  {upcoming && !confirmCancel && <button className="btn-ghost !border-red-200 !py-2 !text-red-600" onClick={() => setConfirmCancel(true)}>Cancel ride</button>}
                  {confirmCancel && <><button className="btn !bg-red-600 !py-2" disabled={busy} onClick={() => act("cancel", { reason: "The driver cancelled" })}>Yes, cancel and tell everyone</button><button className="btn-ghost !py-2" onClick={() => setConfirmCancel(false)}>Keep it</button></>}
                  <span className="ml-auto text-sm text-slate-500">{s.seatsLeft > 0 && upcoming ? `You can take ${s.seatsLeft} more passenger${s.seatsLeft > 1 ? "s" : ""}` : ""}</span>
                </div>
                {upcoming && !acceptedCount && <p className="text-xs text-slate-400">Accept at least one passenger to start the trip (up to 1 hour before departure).</p>}

                <section>
                  <h3 className="mb-3 text-xs font-bold uppercase tracking-wide text-brand-700">Interested passengers ({interests.length})</h3>
                  {!interests.length && <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-400">Nobody has asked yet. People browsing scheduled rides can see this one.</p>}
                  <ul className="space-y-4">
                    {interests.map((i) => {
                      const tooMany = i.status === "pending" && i.seats > s.seatsLeft;
                      return (
                        <li key={i._id} className="rounded-2xl border border-slate-100 p-4">
                          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                            <p className="font-bold">{i.seats} seat{i.seats > 1 ? "s" : ""} · {naira(i.amount)} <span className="font-normal capitalize text-slate-500">({i.paymentMethod})</span></p><InterestStatus status={i.status} />
                          </div>
                          <PartyCard person={i.passenger} role="client" compact />
                          {i.message && <p className="mt-3 rounded-xl bg-slate-50 p-3 text-sm italic text-slate-600">“{i.message}”</p>}
                          {i.declineReason && i.status === "declined" && <p className="mt-2 text-xs text-slate-400">{i.declineReason}</p>}

                          <div className="mt-3 flex flex-wrap items-center gap-2">
                            {i.status === "pending" && declining?.id !== i._id && (
                              <>
                                <button className="btn !py-1.5" disabled={busy || tooMany} title={tooMany ? `Only ${s.seatsLeft} seat(s) left` : ""} onClick={() => act(`interests/${i._id}/accept`)}>Accept</button>
                                <button className="btn-ghost !py-1.5" onClick={() => setDeclining({ id: i._id, reason: "" })}>Decline</button>
                                {tooMany && <span className="text-xs text-amber-700">Needs {i.seats} seats, you only have {s.seatsLeft} left.</span>}
                              </>
                            )}
                            {declining?.id === i._id && (
                              <>
                                <input className="input !w-56 !py-1.5" placeholder="Reason (optional)" value={declining.reason} onChange={(e) => setDeclining({ ...declining, reason: e.target.value })} />
                                <button className="btn !bg-red-600 !py-1.5" disabled={busy} onClick={async () => { await act(`interests/${i._id}/decline`, { reason: declining.reason }); setDeclining(null); }}>Confirm decline</button>
                                <button className="btn-ghost !py-1.5" onClick={() => setDeclining(null)}>Back</button>
                              </>
                            )}
                            {i.status === "accepted" && ["in_progress", "completed"].includes(s.status) && (i.paymentStatus === "paid"
                              ? <span className="rounded-full bg-brand-100 px-2.5 py-1 text-xs font-bold text-brand-700">Paid</span>
                              : <button className="btn-ghost !py-1.5" disabled={busy} onClick={() => act(`interests/${i._id}/confirm-payment`)}>Confirm {naira(i.amount)} received</button>)}
                            {["pending", "accepted"].includes(i.status) && <button className="btn-ghost ml-auto !py-1.5" onClick={() => setOpenChat(openChat === i._id ? null : i._id)}><MessageSquare size={14} />Chat</button>}
                          </div>
                          {openChat === i._id && <Thread scheduleId={scheduleId} interestId={i._id} meId={user._id} />}
                        </li>
                      );
                    })}
                  </ul>
                </section>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}