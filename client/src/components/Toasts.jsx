// client/src/components/Toasts.jsx : live pop-ups. Click one to jump straight to the request or ride.
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getSocket } from "../socket.js";
import { useAuth } from "../App.jsx";
import { linkFor } from "./notificationLink";


export default function Toasts() {
  const { user } = useAuth();
  const go = useNavigate();
  const [list, setList] = useState([]);

  useEffect(() => {
    const s = getSocket();
    const show = (n) => { setList((x) => [...x, n]); setTimeout(() => setList((x) => x.filter((y) => y !== n)), 8000); };
    s.on("notification", show);
    return () => s.off("notification", show);
  }, []);

  const open = (n) => { setList((x) => x.filter((y) => y !== n)); const to = linkFor(n, user.role); if (to) go(to); };

  return (
    <div aria-live="polite" className="fixed right-4 top-4 z-50 space-y-2">
      {list.map((n) => (
        <button key={n._id} onClick={() => open(n)} className="block w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-brand-200 bg-white p-3 text-left shadow-lg transition hover:border-brand-500">
          <p className="font-bold text-slate-900">{n.title}</p>
          <p className="text-sm text-slate-500">{n.body}</p>
          {linkFor(n, user.role) && <p className="mt-1 text-xs font-bold text-brand-700">View details</p>}
        </button>
      ))}
    </div>
  );
}