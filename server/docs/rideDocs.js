


// // server/docs/rideDocs.js : Swagger paths for the ride system (used by the mobile app too)
// const sec = [{ bearerAuth: [] }];
// const P = (name) => ({ in: "path", name, required: true, schema: { type: "string" } });
// const Q = (name) => ({ in: "query", name, schema: { type: "string" } });
// const body = (props, type = "application/json") => ({ required: true, content: { [type]: { schema: { type: "object", properties: Object.fromEntries(Object.entries(props).map(([k, v]) => [k, v === "file" ? { type: "string", format: "binary" } : { type: v }])) } } } });
// const op = (method, tag, summary, { params = [], b, type } = {}) => ({ [method]: { tags: [tag], summary, security: sec, parameters: params, ...(b && { requestBody: body(b, type) }), responses: { 200: { description: "OK" }, 400: { description: "Validation error" }, 403: { description: "Forbidden (e.g. LIVENESS_REQUIRED)" } } } });
// const id = [P("id")];
// export const ridePaths = {
//   "/geo/autocomplete": op("get", "Geo", "Address suggestions (min 3 chars, cached). Pass the same `session` UUID for one search, then reuse it in /geo/place.", { params: [Q("q"), Q("session"), Q("lat"), Q("lng")] }),
//   "/geo/place/{id}": op("get", "Geo", "Resolve a suggestion to address + coordinates (ends the billing session)", { params: [P("id"), Q("session")] }),
//   "/geo/reverse": op("get", "Geo", "Coordinates to address (free Nominatim, cached) used to prefill current location", { params: [Q("lat"), Q("lng")] }),
//   "/geo/quote": op("post", "Geo", "Distance, minutes, polyline and fare at ₦400/km, plus allowed price band (±30%)", { b: { pickup: "object", destination: "object" } }),
//   "/geo/airports": op("get", "Geo", "Airport pickup: all airports by state (local data, free)"),
//   "/geo/airport": op("get", "Geo", "Airport pickup: coordinates for one airport (cached). Then call /geo/quote as for a normal ride.", { params: [Q("state"), Q("name")] }),
//   "/rides": op("post", "Rides", "Book a ride or an AIRPORT PICKUP (serviceType=airport + airportState + airportName; the server resolves the pickup coordinates itself). Client, liveness required. multipart: picture is optional and goes to Cloudinary.", { type: "multipart/form-data", b: { pickupAddress: "string", pickupLat: "number", pickupLng: "number", destinationAddress: "string", destLat: "number", destLng: "number", desiredPrice: "number", passengerNum: "number", rideOption: "string", paymentMethod: "string", serviceType: "string", airportState: "string", airportName: "string", forSomeoneElse: "boolean", bookingName: "string", bookingPhone: "string", bookingRelationship: "string", whoPays: "string", picture: "file" } }),
//   "/rides/active": op("get", "Rides", "My current ride, if any"),
//   "/rides/{id}": op("get", "Rides", "Ride with populated client, driver and driver offers", { params: id }),
//   "/rides/{id}/messages": op("get", "Rides", "Chat history", { params: id }),
//   "/rides/{id}/respond": op("post", "Driver", "Driver accepts / negotiates / rejects a request", { params: id, b: { action: "string", offeredPrice: "number", message: "string" } }),
//   "/rides/{id}/approve": op("post", "Client", "Approve ONE driver (accepting a negotiated price if any). All other drivers are auto-declined.", { params: id, b: { driverId: "string" } }),
//   "/rides/{id}/decline": op("post", "Client", "Decline one driver's offer", { params: id, b: { driverId: "string" } }),
//   "/rides/{id}/start": op("post", "Driver", "Start ride (must be within 500 m of pickup; client can no longer cancel)", { params: id }),
//   "/rides/{id}/end": op("post", "Driver", "End ride; payment becomes due", { params: id }),
//   "/rides/{id}/confirm-payment": op("post", "Driver", "Mark payment received", { params: id }),
//   "/rides/{id}/cancel": op("post", "Rides", "Cancel (client or driver) before the ride starts", { params: id, b: { reason: "string" } }),
//   "/rides/{id}/rate": op("post", "Rides", "Rate the other party after completion", { params: id, b: { rating: "number", review: "string" } }),
//   "/rides/{id}/report": op("post", "Rides", "Report the other party", { params: id, b: { reason: "string", details: "string" } }),
//   "/rides/{id}/sos": op("post", "Rides", "Emergency button: alerts the other party and all admins with location", { params: id, b: { lat: "number", lng: "number" } }),
//   "/drivers/ride-type-request": op("post", "Driver", "Choose ride types + reason + vehicle photo for admin approval (liveness required)", { type: "multipart/form-data", b: { types: "string", reason: "string", vehiclePhoto: "file" } }),
//   "/drivers/admin/requests": op("get", "Admin", "Pending ride-type requests with reason and vehicle photo", { params: [Q("status")] }),
//   "/drivers/admin/requests/{id}": op("patch", "Admin", "Approve (with approvedTypes) or reject a driver's request", { params: id, b: { status: "string", approvedTypes: "array", adminNote: "string" } }),
//   "/notifications": op("get", "Notifications", "My notifications + unread count"),
//   "/notifications/read": op("patch", "Notifications", "Mark all read"),
// };
// export const socketDocs = `
// ## Real-time (Socket.IO)
// Connect to the API origin with \`io(url, { auth: { token: JWT } })\`. Each user is auto-joined to \`user:<id>\`.

// **Client → server:** \`driver:online {lat,lng}\` · \`driver:offline\` · \`location:update {lat,lng,rideId?}\` (send every ~5 s) · \`chat:send {rideId,text}\` · \`call:signal {rideId,type:offer|answer|ice|end|reject,data}\` (WebRTC audio)

// **Server → client:** \`ride:request\` (drivers) · \`ride:driver_response\` · \`ride:assigned\` · \`ride:closed\` · \`ride:offer_declined\` · \`ride:started\` · \`ride:completed\` · \`ride:cancelled\` · \`ride:arrived_destination\` · \`ride:payment\` · \`ride:peer_location {lat,lng,by,etaMin}\` · \`ride:sos\` · \`chat:message\` · \`call:signal\` · \`notification\` · \`driver:status\` · \`driver:error {code}\`

// State changes (book, respond, approve, start, end, cancel, rate, report, SOS) are REST calls; events are only delivery.`;





// server/docs/rideDocs.js : Swagger paths for the ride system (used by the mobile app too)
const sec = [{ bearerAuth: [] }];
const P = (name) => ({ in: "path", name, required: true, schema: { type: "string" } });
const Q = (name) => ({ in: "query", name, schema: { type: "string" } });
const body = (props, type = "application/json") => ({ required: true, content: { [type]: { schema: { type: "object", properties: Object.fromEntries(Object.entries(props).map(([k, v]) => [k, v === "file" ? { type: "string", format: "binary" } : { type: v }])) } } } });
const op = (method, tag, summary, { params = [], b, type } = {}) => ({ [method]: { tags: [tag], summary, security: sec, parameters: params, ...(b && { requestBody: body(b, type) }), responses: { 200: { description: "OK" }, 400: { description: "Validation error" }, 403: { description: "Forbidden (e.g. LIVENESS_REQUIRED)" } } } });
const id = [P("id")];
export const ridePaths = {
  "/geo/autocomplete": op("get", "Geo", "Address suggestions (min 3 chars, cached). Pass the same `session` UUID for one search, then reuse it in /geo/place.", { params: [Q("q"), Q("session"), Q("lat"), Q("lng")] }),
  "/geo/place/{id}": op("get", "Geo", "Resolve a suggestion to address + coordinates (ends the billing session)", { params: [P("id"), Q("session")] }),
  "/geo/reverse": op("get", "Geo", "Coordinates to address (free Nominatim, cached) used to prefill current location", { params: [Q("lat"), Q("lng")] }),
  "/geo/quote": op("post", "Geo", "Distance, minutes, polyline and fare at ₦400/km, plus allowed price band (±30%)", { b: { pickup: "object", destination: "object" } }),
  "/geo/airports": op("get", "Geo", "Airport pickup: all airports by state (local data, free)"),
  "/geo/airport": op("get", "Geo", "Airport pickup: coordinates for one airport (cached). Then call /geo/quote as for a normal ride.", { params: [Q("state"), Q("name")] }),
  "/rides": op("post", "Rides", "Book a ride or an AIRPORT PICKUP (serviceType=airport + airportState + airportName; the server resolves the pickup coordinates itself). Client, liveness required. multipart: picture is optional and goes to Cloudinary.", { type: "multipart/form-data", b: { pickupAddress: "string", pickupLat: "number", pickupLng: "number", destinationAddress: "string", destLat: "number", destLng: "number", desiredPrice: "number", passengerNum: "number", rideOption: "string", paymentMethod: "string", student: "boolean", serviceType: "string", airportState: "string", airportName: "string", forSomeoneElse: "boolean", bookingName: "string", bookingPhone: "string", bookingRelationship: "string", whoPays: "string", picture: "file" } }),
  "/rides/active": op("get", "Rides", "My current ride, if any"),
  "/rides/{id}": op("get", "Rides", "Ride with populated client, driver and driver offers", { params: id }),
  "/rides/{id}/messages": op("get", "Rides", "Chat history", { params: id }),
  "/rides/{id}/respond": op("post", "Driver", "Driver accepts / negotiates / rejects a request", { params: id, b: { action: "string", offeredPrice: "number", message: "string" } }),
  "/rides/{id}/approve": op("post", "Client", "Approve ONE driver (accepting a negotiated price if any). All other drivers are auto-declined.", { params: id, b: { driverId: "string" } }),
  "/rides/{id}/decline": op("post", "Client", "Decline one driver's offer", { params: id, b: { driverId: "string" } }),
  "/rides/{id}/start": op("post", "Driver", "Start ride (must be within 500 m of pickup; client can no longer cancel)", { params: id }),
  "/rides/{id}/end": op("post", "Driver", "End ride; payment becomes due", { params: id }),
  "/rides/{id}/confirm-payment": op("post", "Driver", "Mark payment received", { params: id }),
  "/rides/{id}/cancel": op("post", "Rides", "Cancel (client or driver) before the ride starts", { params: id, b: { reason: "string" } }),
  "/rides/{id}/rate": op("post", "Rides", "Rate the other party after completion", { params: id, b: { rating: "number", review: "string" } }),
  "/rides/{id}/report": op("post", "Rides", "Report the other party", { params: id, b: { reason: "string", details: "string" } }),
  "/rides/{id}/sos": op("post", "Rides", "Emergency button: alerts the other party and all admins with location", { params: id, b: { lat: "number", lng: "number" } }),
  "/drivers/ride-type-request": op("post", "Driver", "Choose ride types + reason + vehicle photo for admin approval (liveness required)", { type: "multipart/form-data", b: { types: "string", reason: "string", vehiclePhoto: "file" } }),
  "/drivers/admin/requests": op("get", "Admin", "Pending ride-type requests with reason and vehicle photo", { params: [Q("status")] }),
  "/drivers/admin/requests/{id}": op("patch", "Admin", "Approve (with approvedTypes) or reject a driver's request", { params: id, b: { status: "string", approvedTypes: "array", adminNote: "string" } }),
  "/notifications": op("get", "Notifications", "My notifications + unread count"),
  "/notifications/read": op("patch", "Notifications", "Mark all read"),
};
export const socketDocs = `
## Real-time (Socket.IO)
Connect to the API origin with \`io(url, { auth: { token: JWT } })\`. Each user is auto-joined to \`user:<id>\`.

**Client → server:** \`driver:online {lat,lng}\` · \`driver:offline\` · \`location:update {lat,lng,rideId?}\` (send every ~5 s) · \`chat:send {rideId,text}\` · \`call:signal {rideId,type:offer|answer|ice|end|reject,data}\` (WebRTC audio)

**Server → client:** \`ride:request\` (drivers) · \`ride:driver_response\` · \`ride:assigned\` · \`ride:closed\` · \`ride:offer_declined\` · \`ride:started\` · \`ride:completed\` · \`ride:cancelled\` · \`ride:arrived_destination\` · \`ride:payment\` · \`ride:peer_location {lat,lng,by,etaMin}\` · \`ride:sos\` · \`chat:message\` · \`call:signal\` · \`notification\` · \`driver:status\` · \`driver:error {code}\`

State changes (book, respond, approve, start, end, cancel, rate, report, SOS) are REST calls; events are only delivery.`;