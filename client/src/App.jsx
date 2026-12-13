// import { createContext, useContext, useEffect, useState } from "react";
// import { Navigate, Route, Routes } from "react-router-dom";
// import { api } from "./api.js";
// import { closeSocket } from "./socket.js";
// import DriverProvider, { DRIVER_ONLINE_KEY } from "./context/DriverContext.jsx";
// import { Signup, Verify, Login, Forgot, Reset } from "./pages/Auth.jsx";
// import Onboarding from "./pages/Onboarding.jsx";
// import Dashboard from "./pages/Dashboard.jsx";

// const Ctx = createContext();
// export const useAuth = () => useContext(Ctx);

// export default function App() {
//   const [user, setUser] = useState(null);
//   const [ready, setReady] = useState(false);

//   // Restore the session on page load
//   useEffect(() => {
//     if (!localStorage.getItem("edrive_token")) return setReady(true);

//     api("/users/me")
//       .then((d) => setUser(d.user))
//       .catch(() => {
//         localStorage.removeItem("edrive_token");
//         localStorage.removeItem(DRIVER_ONLINE_KEY);
//       })
//       .finally(() => setReady(true));
//   }, []);

//   // Reset the socket on every login/logout so it never reuses the previous user's token
//   const login = ({ token, user }) => {
//     closeSocket();
//     localStorage.setItem("edrive_token", token);
//     setUser(user);
//   };

//   const logout = () => {
//     closeSocket();
//     localStorage.removeItem("edrive_token");
//     localStorage.removeItem(DRIVER_ONLINE_KEY); // next login must not auto-go-online
//     setUser(null);
//   };

//   if (!ready) return null;

//   const home = user
//     ? user.onboardingComplete
//       ? "/dashboard?tab=overview"
//       : "/onboarding"
//     : "/login";

//   // Logged-in users are redirected away from guest pages
//   const guest = (el) => (user ? <Navigate to={home} /> : el);

//   return (
//     <Ctx.Provider value={{ user, setUser, login, logout }}>
//       <DriverProvider>
//         <Routes>
//           <Route path="/signup" element={guest(<Signup />)} />
//           <Route path="/login" element={guest(<Login />)} />
//           <Route path="/verify" element={<Verify />} />
//           <Route path="/forgot" element={<Forgot />} />
//           <Route path="/reset" element={<Reset />} />

//           <Route
//             path="/onboarding"
//             element={
//               user ? (
//                 user.onboardingComplete ? (
//                   <Navigate to="/dashboard?tab=overview" />
//                 ) : (
//                   <Onboarding />
//                 )
//               ) : (
//                 <Navigate to="/login" />
//               )
//             }
//           />

//           <Route
//             path="/dashboard"
//             element={
//               user ? (
//                 user.onboardingComplete ? (
//                   <Dashboard />
//                 ) : (
//                   <Navigate to="/onboarding" />
//                 )
//               ) : (
//                 <Navigate to="/login" />
//               )
//             }
//           />

//           <Route path="*" element={<Navigate to={home} />} />
//         </Routes>
//       </DriverProvider>
//     </Ctx.Provider>
//   );
// }


// client/src/App.jsx
import { createContext, useContext, useEffect, useState } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { api } from "./api.js";
import { closeSocket } from "./socket.js";
import DriverProvider from "./context/DriverContext.jsx";
import { Signup, Verify, Login, Forgot, Reset } from "./pages/Auth.jsx";
import Onboarding from "./pages/Onboarding.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import LandingPage from "./pages/Home.jsx"

const Ctx = createContext();
export const useAuth = () => useContext(Ctx);

export default function App() {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  // Restore the session on page load
  useEffect(() => {
    if (!localStorage.getItem("edrive_token")) return setReady(true);
    api("/users/me")
      .then((d) => setUser(d.user))
      .catch(() => localStorage.removeItem("edrive_token"))
      .finally(() => setReady(true));
  }, []);

  // Reset the socket on every login/logout so it never reuses the previous user's token
  const login = ({ token, user }) => {
    closeSocket();
    localStorage.setItem("edrive_token", token);
    setUser(user);
  };
  const logout = () => {
    closeSocket();
    localStorage.removeItem("edrive_token");
    localStorage.removeItem("edrive_driver_online");
    setUser(null);
  };

  if (!ready) return null;

  const home = user ? (user.onboardingComplete ? "/dashboard?tab=overview" : "/onboarding") : "/";
  const guest = (el) => (user ? <Navigate to={home} /> : el);
  const gate = (el) => (!user ? <Navigate to="/login" /> : user.onboardingComplete ? el : <Navigate to="/onboarding" />);

  return (
    <Ctx.Provider value={{ user, setUser, login, logout }}>
      {/* DriverProvider keeps online state, requests and GPS alive across tabs */}
      <DriverProvider>
        <Routes>
          <Route path="/signup" element={guest(<Signup />)} />
          <Route path="/login" element={guest(<Login />)} />
          <Route path="/verify" element={<Verify />} />
          <Route path="/forgot" element={<Forgot />} />
          <Route path="/reset" element={<Reset />} />
          <Route path="/" element={<LandingPage />} />
          <Route path="/onboarding" element={user ? (user.onboardingComplete ? <Navigate to="/dashboard?tab=overview" /> : <Onboarding />) : <Navigate to="/login" />} />
          <Route path="/dashboard" element={gate(<Dashboard />)} />
          <Route path="*" element={<Navigate to={home} />} />
        </Routes>
      </DriverProvider>
    </Ctx.Provider>
  );
}