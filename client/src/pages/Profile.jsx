// import { useState } from "react";
// import { Trash2, KeyRound } from "lucide-react";
// import { api } from "../api.js";
// import { useAuth } from "../App.jsx";
// import { Field, Err, PasswordMeter } from "../components/ui.jsx";
// import { Card } from "../components/shared.jsx";
// import Liveness from "../components/liveness.jsx";

// export default function Profile() {
//   const { user, setUser, logout } = useAuth();
//   const [pw, setPw] = useState({ currentPassword: "", newPassword: "" });
//   const [msg, setMsg] = useState("");
//   const [err, setErr] = useState("");
//   const [delPw, setDelPw] = useState("");
//   const [confirm, setConfirm] = useState(false);

//   const change = async (e) => {
//     e.preventDefault();
//     setErr("");
//     setMsg("");
//     try {
//       const res = await api("/users/change-password", {
//         method: "POST",
//         body: pw,
//       });
//       setMsg(res.message);
//       setPw({ currentPassword: "", newPassword: "" });
//     } catch (x) {
//       setErr(x.message);
//     }
//   };

//   const del = async () => {
//     try {
//       await api("/users/me", { method: "DELETE", body: { password: delPw } });
//       logout();
//     } catch (x) {
//       setErr(x.message);
//     }
//   };

//   const pic = async (e) => {
//     const fd = new FormData();
//     fd.append("profilePicture", e.target.files[0]);
//     const res = await api("/users/me", { method: "PATCH", form: fd });
//     setUser(res.user);
//   };

//   return (
//     <div className="grid gap-6 lg:grid-cols-2">
//       {/* Details + photo */}
//       <Card title="Your details">
//         <div className="mb-4 flex items-center gap-4">
//           <div className="grid h-20 w-20 place-items-center overflow-hidden rounded-full bg-brand-100 text-2xl font-extrabold text-brand-700">
//             {user.profilePicture ? (
//               <img
//                 src={user.profilePicture}
//                 alt=""
//                 className="h-full w-full object-cover"
//               />
//             ) : (
//               user.firstName[0]
//             )}
//           </div>
//           <label className="btn-ghost cursor-pointer">
//             Change photo
//             <input type="file" accept="image/*" hidden onChange={pic} />
//           </label>
//         </div>

//         <p className="font-bold">
//           {user.firstName} {user.lastName}
//         </p>
//         <p className="text-sm text-slate-500">
//           {user.email} · {user.phoneNumber}
//         </p>
//         <p className="mt-1 text-sm capitalize text-brand-700">{user.role}</p>
//       </Card>

//       {/* Face check */}
//       <Liveness />

//       {/* Change password */}
//       <Card title="Change password" icon={KeyRound}>
//         <form onSubmit={change}>
//           <Err msg={err} />
//           {msg && <p className="mb-3 text-sm text-brand-700">{msg}</p>}

//           <Field label="Current password">
//             <input
//               required
//               type="password"
//               className="input"
//               value={pw.currentPassword}
//               onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })}
//             />
//           </Field>

//           <Field label="New password">
//             <input
//               required
//               type="password"
//               className="input"
//               value={pw.newPassword}
//               onChange={(e) => setPw({ ...pw, newPassword: e.target.value })}
//             />
//           </Field>

//           <PasswordMeter value={pw.newPassword} />
//           <button className="btn">Update password</button>
//         </form>
//       </Card>

//       {/* Delete account */}
//       <Card title="Delete account" icon={Trash2}>
//         <p className="mb-3 text-sm text-slate-500">
//           Your account is deactivated and hidden. Enter your password to
//           confirm.
//         </p>

//         {!confirm ? (
//           <button
//             className="btn-ghost !border-red-200 !text-red-600"
//             onClick={() => setConfirm(true)}
//           >
//             Delete my account
//           </button>
//         ) : (
//           <div className="flex gap-2">
//             <input
//               type="password"
//               placeholder="Password"
//               className="input"
//               value={delPw}
//               onChange={(e) => setDelPw(e.target.value)}
//             />
//             <button className="btn !bg-red-600" onClick={del}>
//               Confirm
//             </button>
//           </div>
//         )}
//       </Card>
//     </div>
//   );
// }




// client/src/pages/Profile.jsx
import { useState } from "react";
import { Camera, KeyRound, Trash2 } from "lucide-react";
import { api } from "../api.js";
import { useAuth } from "../App.jsx";
import { Field, Err, PasswordMeter } from "../components/ui.jsx";
import { Card } from "../components/shared.jsx";
import Liveness from "../components/liveness.jsx";
import ProfileForm from "../components/ProfileForm.jsx";

export default function Profile() {
  const { user, setUser, logout } = useAuth();
  const [pw, setPw] = useState({ currentPassword: "", newPassword: "" });
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [delPw, setDelPw] = useState("");
  const [delErr, setDelErr] = useState("");
  const [confirm, setConfirm] = useState(false);

  const changePassword = async (e) => {
    e.preventDefault();
    setErr(""); setMsg("");
    try {
      const res = await api("/users/change-password", { method: "POST", body: pw });
      setMsg(res.message);
      setPw({ currentPassword: "", newPassword: "" });
    } catch (x) {
      setErr(x.message);
    }
  };

  const deleteAccount = async () => {
    try {
      await api("/users/me", { method: "DELETE", body: { password: delPw } });
      logout();
    } catch (x) {
      setDelErr(x.message);
    }
  };

  const changePhoto = async (e) => {
    const fd = new FormData();
    fd.append("profilePicture", e.target.files[0]);
    const res = await api("/users/me", { method: "PATCH", form: fd });
    setUser(res.user);
  };

  return (
    <div className="space-y-6">
      {/* Identity header */}
      <section className="flex flex-wrap items-center gap-5 rounded-2xl bg-white p-6 shadow-sm">
        <div className="grid h-24 w-24 place-items-center overflow-hidden rounded-full bg-brand-100 text-3xl font-extrabold text-brand-700">
          {user.profilePicture ? <img src={user.profilePicture} alt="" className="h-full w-full object-cover" /> : user.firstName[0]}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xl font-extrabold text-slate-900">{user.firstName} {user.lastName}</p>
          <p className="truncate text-sm text-slate-500">{user.email} · {user.phoneNumber}</p>
          <p className="mt-1 inline-block rounded-full bg-brand-50 px-3 py-1 text-xs font-bold capitalize text-brand-700">{user.role}</p>
        </div>
        <label className="btn-ghost cursor-pointer">
          <Camera size={16} /> Change photo
          <input type="file" accept="image/*" hidden onChange={changePhoto} />
        </label>
      </section>

      {/* Editable details (prefilled) */}
      <ProfileForm />

      <div className="grid gap-6 lg:grid-cols-2">
        <Liveness />

        <Card title="Change password" icon={KeyRound}>
          <form onSubmit={changePassword}>
            <Err msg={err} />
            {msg && <p className="mb-3 text-sm text-brand-700">{msg}</p>}
            <Field label="Current password">
              <input required type="password" className="input" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} />
            </Field>
            <Field label="New password">
              <input required type="password" className="input" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} />
            </Field>
            <PasswordMeter value={pw.newPassword} />
            <button className="btn">Update password</button>
          </form>
        </Card>
      </div>

      <Card title="Delete account" icon={Trash2}>
        <p className="mb-3 text-sm text-slate-500">Your account is deactivated and hidden. Enter your password to confirm.</p>
        <Err msg={delErr} />
        {!confirm ? (
          <button className="btn-ghost !border-red-200 !text-red-600" onClick={() => setConfirm(true)}>Delete my account</button>
        ) : (
          <div className="flex max-w-md gap-2">
            <input type="password" placeholder="Password" className="input" value={delPw} onChange={(e) => setDelPw(e.target.value)} />
            <button className="btn !bg-red-600" onClick={deleteAccount}>Confirm</button>
          </div>
        )}
      </Card>
    </div>
  );
}