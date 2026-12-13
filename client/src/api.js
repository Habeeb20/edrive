const base = `${import.meta.env.VITE_BACKEND_URL}/api`;
export const api = async (path, { method = "GET", body, form } = {}) => {
  const token = localStorage.getItem("edrive_token");
  const res = await fetch(base + path, { method,
    headers: { ...(token && { Authorization: `Bearer ${token}` }), ...(body && { "Content-Type": "application/json" }) },
    body: form || (body && JSON.stringify(body)) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.message || "Something went wrong"), { data });
  return data;
};
