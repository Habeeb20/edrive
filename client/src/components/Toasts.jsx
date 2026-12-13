// client/src/components/Toasts.jsx : real-time notifications
import { useEffect, useState } from "react";
import { getSocket } from "../socket.js";
export default function Toasts() {
  const [list, setList] = useState([]);
  useEffect(() => {
    const s = getSocket();
    const h = (n) => { setList((x) => [...x, n]); setTimeout(() => setList((x) => x.filter((y) => y !== n)), 6000); };
    s.on("notification", h); return () => s.off("notification", h);
  }, []);
  return <div aria-live="polite" className="fixed right-4 top-4 z-50 space-y-2">{list.map((n) => (
    <div key={n._id} className="w-72 rounded-xl border border-brand-200 bg-white p-3 shadow-lg"><p className="font-bold text-slate-900">{n.title}</p><p className="text-sm text-slate-500">{n.body}</p></div>))}</div>;
}