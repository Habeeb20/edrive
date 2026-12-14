// client/src/hooks/useOwnerRequests.js : live count of rental requests waiting for this owner (drivers and agents)
import { useEffect, useState } from "react";
import { api } from "../api.js";
import { getSocket } from "../socket.js";
import { useAuth } from "../App.jsx";

export default function useOwnerRequests() {
  const { user } = useAuth();
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!["driver", "agent"].includes(user.role)) return;
    const s = getSocket();
    const load = () => api("/rentals?as=owner&status=requested&limit=1").then((d) => setCount(d.total)).catch(() => {});
    load();
    s.on("rental:requested", load);
    s.on("rental:updated", load);
    return () => { s.off("rental:requested", load); s.off("rental:updated", load); };
  }, [user.role]);

  return count;
}