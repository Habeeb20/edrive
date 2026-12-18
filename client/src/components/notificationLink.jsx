// // client/src/components/notificationLink.js : where a notification takes you when clicked
// export const linkFor = (n, role) => {
//   const d = n.data || {};
//   // The dashboard moves you to the right side of the rental (my booking, or a request for my truck)
//   if (d.rentalId) return `/dashboard?tab=rental&open=${d.rentalId}`;
//   if (n.type === "truck") return `/dashboard?tab=${role === "admin" ? "approvetrucks" : "trucks"}`;
//   if (n.type === "commission") return `/dashboard?tab=${role === "admin" ? "commission" : "dues"}`;
//   if (n.type === "forced_offline") return "/dashboard?tab=drive";
//   if (d.rideId) return `/dashboard?tab=${role === "client" ? "book" : "drive"}`;
//   return null;
// };

// export const timeAgo = (date) => {
//   const s = Math.max(1, Math.round((Date.now() - new Date(date)) / 1000));
//   if (s < 60) return "just now";
//   if (s < 3600) return `${Math.floor(s / 60)} min ago`;
//   if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
//   return new Date(date).toLocaleDateString("en-NG", { day: "numeric", month: "short" });
// };


// client/src/components/notificationLink.js : where a notification takes you when clicked
export const linkFor = (n, role) => {
  const d = n.data || {};
  // Scheduled rides (the page opens the ride and shows the right side for you)
  if (d.scheduleId) return `/dashboard?tab=my-schedules&open=${d.scheduleId}`;
  // The dashboard moves you to the right side of the rental (my booking, or a request for my truck)
  if (d.rentalId) return `/dashboard?tab=rental&open=${d.rentalId}`;
  if (n.type === "truck") return `/dashboard?tab=${role === "admin" ? "approvetrucks" : "trucks"}`;
  if (n.type === "commission") return `/dashboard?tab=${role === "admin" ? "commission" : "dues"}`;
  if (n.type === "forced_offline") return "/dashboard?tab=drive";
  if (d.rideId) return `/dashboard?tab=${role === "client" ? "book" : "drive"}`;
  return null;
};

export const timeAgo = (date) => {
  const s = Math.max(1, Math.round((Date.now() - new Date(date)) / 1000));
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(date).toLocaleDateString("en-NG", { day: "numeric", month: "short" });
};