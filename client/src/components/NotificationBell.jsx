// client/src/components/NotificationBell.jsx : history of every notification, so nothing is missed while offline
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, CheckCheck } from "lucide-react";
import { api } from "../api.js";
import { getSocket } from "../socket.js";
import { useAuth } from "../App.jsx";
import { linkFor, timeAgo } from "./notificationLink";

export default function NotificationBell() {
  const { user } = useAuth();
  const go = useNavigate();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const box = useRef();

  useEffect(() => {
    api("/notifications").then((d) => { setItems(d.notifications); setUnread(d.unread); }).catch(() => {});
    const s = getSocket();
    const add = (n) => { setItems((x) => [n, ...x].slice(0, 50)); setUnread((u) => u + 1); };
    s.on("notification", add);
    return () => s.off("notification", add);
  }, []);

  useEffect(() => {
    if (!open) return;
    const outside = (e) => !box.current?.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", outside);
    window.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", outside); window.removeEventListener("keydown", esc); };
  }, [open]);

  const markAll = async () => {
    await api("/notifications/read", { method: "PATCH" }).catch(() => {});
    setItems((x) => x.map((n) => ({ ...n, read: true })));
    setUnread(0);
  };
  const openItem = (n) => { setOpen(false); const to = linkFor(n, user.role); if (to) go(to); };

  return (
    <div ref={box} className="relative">
      <button onClick={() => setOpen(!open)} aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`} aria-expanded={open}
        className="relative rounded-xl p-2 text-slate-600 hover:bg-brand-50">
        <Bell size={20} />
        {unread > 0 && <span className="absolute -right-0.5 -top-0.5 grid min-w-[18px] place-items-center rounded-full bg-red-500 px-1 text-[11px] font-bold leading-[18px] text-white">{unread > 9 ? "9+" : unread}</span>}
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-96 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-2xl">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <p className="font-extrabold">Notifications</p>
            {unread > 0 && <button onClick={markAll} className="flex items-center gap-1 text-xs font-bold text-brand-700"><CheckCheck size={14} />Mark all read</button>}
          </div>
          <ul className="max-h-96 overflow-y-auto">
            {!items.length && <li className="px-4 py-10 text-center text-sm text-slate-400">Nothing yet. New requests and updates appear here.</li>}
            {items.map((n) => (
              <li key={n._id}>
                <button onClick={() => openItem(n)} className={`flex w-full gap-3 border-b border-slate-50 px-4 py-3 text-left hover:bg-slate-50 ${n.read ? "" : "bg-brand-50/60"}`}>
                  <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.read ? "bg-transparent" : "bg-brand-600"}`} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold text-slate-900">{n.title}</span>
                    <span className="line-clamp-2 text-sm text-slate-600">{n.body}</span>
                    <span className="text-xs text-slate-400">{timeAgo(n.createdAt)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}