import { io } from "socket.io-client";

const URL = import.meta.env.VITE_SOCKET_URL || "http://localhost:2020"; // your API origin, not the Vite port
let s;

export const getSocket = () =>
  (s ||= io(URL, { auth: (cb) => cb({ token: localStorage.getItem("edrive_token") }) }));

export const closeSocket = () => { s?.disconnect(); s = null; };