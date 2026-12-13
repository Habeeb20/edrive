// import { useState } from "react";
// import { Link, useNavigate, useSearchParams } from "react-router-dom";
// import { AuthShell, Field, Err, PasswordMeter, strength } from "../components/ui.jsx";
// import { api } from "../api.js";
// import { useAuth } from "../App.jsx";
// import { User, Car, Briefcase } from "lucide-react";

// const useForm = (init) => { const [f, s] = useState(init); return [f, (k) => (e) => s({ ...f, [k]: e.target.value }), s]; };
// const ROLES = [["client", "Rider", User], ["driver", "Driver", Car], ["agent", "Agent", Briefcase]];

// export const Signup = () => {
//   const nav = useNavigate(); const [q] = useSearchParams();
//   const [f, on, set] = useForm({ firstName: "", lastName: "", email: "", phoneNumber: "", password: "", role: "client", referralCode: q.get("ref") || "" });
//   const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
//   const submit = async (e) => { e.preventDefault(); setErr("");
//     if (strength(f.password) < 5) return setErr("Choose a stronger password");
//     setBusy(true);
//     try { await api("/auth/signup", { method: "POST", body: f }); nav(`/verify?email=${encodeURIComponent(f.email)}`); } catch (x) { setErr(x.message); } setBusy(false); };
//   return (<AuthShell title="Create your account" sub="Takes about two minutes.">
//     <form onSubmit={submit}><Err msg={err} />
//       <div className="mb-4 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Role">
//         {ROLES.map(([v, l, I]) => <button type="button" key={v} role="radio" aria-checked={f.role === v} onClick={() => set({ ...f, role: v })}
//           className={`flex flex-col items-center gap-1 rounded-xl border-2 py-3 text-sm font-bold ${f.role === v ? "border-brand-600 bg-brand-50 text-brand-700" : "border-slate-200 text-slate-500"}`}><I size={22} />{l}</button>)}
//       </div>
//       <div className="grid grid-cols-2 gap-3"><Field label="First name"><input required className="input" value={f.firstName} onChange={on("firstName")} /></Field>
//         <Field label="Last name"><input required className="input" value={f.lastName} onChange={on("lastName")} /></Field></div>
//       <Field label="Email"><input required type="email" className="input" value={f.email} onChange={on("email")} /></Field>
//       <Field label="Phone number"><input required inputMode="numeric" pattern="\d{11}" title="11 digits" className="input" value={f.phoneNumber} onChange={on("phoneNumber")} /></Field>
//       <Field label="Password"><input required type="password" className="input" value={f.password} onChange={on("password")} /></Field>
//       <PasswordMeter value={f.password} />
//       <Field label="Referral code (optional)"><input className="input uppercase" value={f.referralCode} onChange={on("referralCode")} /></Field>
//       <button className="btn w-full" disabled={busy}>{busy ? "Creating..." : "Create account"}</button>
//     </form>
//     <p className="mt-5 text-center text-sm text-slate-500">Have an account? <Link to="/login" className="font-bold text-brand-700">Log in</Link></p>
//   </AuthShell>);
// };

// export const Verify = () => {
//   const [q] = useSearchParams(); const email = q.get("email"); const { login } = useAuth(); const nav = useNavigate();
//   const [otp, setOtp] = useState(""); const [err, setErr] = useState(""); const [info, setInfo] = useState("");
//   const submit = async (e) => { e.preventDefault(); try { const d = await api("/auth/verify-email", { method: "POST", body: { email, otp } }); login(d); nav("/onboarding"); } catch (x) { setErr(x.message); } };
//   const resend = async () => { await api("/auth/resend-otp", { method: "POST", body: { email } }); setInfo("A new code is on its way."); };
//   return (<AuthShell title="Check your email" sub={`We sent a 6-digit code to ${email}.`}>
//     <form onSubmit={submit}><Err msg={err} />{info && <p className="mb-4 text-sm text-brand-700">{info}</p>}
//       <Field label="Verification code"><input required inputMode="numeric" maxLength={6} className="input text-center text-2xl font-bold tracking-[0.5em]" value={otp} onChange={(e) => setOtp(e.target.value)} /></Field>
//       <button className="btn w-full">Verify email</button></form>
//     <button onClick={resend} className="mt-4 w-full text-sm font-bold text-brand-700">Resend code</button>
//   </AuthShell>);
// };

// export const Login = () => {
//   const { login } = useAuth(); const nav = useNavigate(); const [f, on] = useForm({ email: "", password: "" }); const [err, setErr] = useState("");
//   const submit = async (e) => { e.preventDefault(); try { const d = await api("/auth/login", { method: "POST", body: f }); login(d); nav(d.user.onboardingComplete ? "/dashboard?tab=overview" : "/onboarding"); }
//     catch (x) { if (x.data?.needsVerification) { await api("/auth/resend-otp", { method: "POST", body: { email: f.email } }); nav(`/verify?email=${encodeURIComponent(f.email)}`); } else setErr(x.message); } };
//   return (<AuthShell title="Welcome back" sub="Log in to continue.">
//     <form onSubmit={submit}><Err msg={err} />
//       <Field label="Email"><input required type="email" className="input" value={f.email} onChange={on("email")} /></Field>
//       <Field label="Password"><input required type="password" className="input" value={f.password} onChange={on("password")} /></Field>
//       <div className="mb-5 text-right"><Link to="/forgot" className="text-sm font-bold text-brand-700">Forgot password?</Link></div>
//       <button className="btn w-full">Log in</button></form>
//     <p className="mt-5 text-center text-sm text-slate-500">New here? <Link to="/signup" className="font-bold text-brand-700">Create an account</Link></p>
//   </AuthShell>);
// };

// export const Forgot = () => {
//   const nav = useNavigate(); const [email, setEmail] = useState("");
//   const submit = async (e) => { e.preventDefault(); await api("/auth/forgot-password", { method: "POST", body: { email } }); nav(`/reset?email=${encodeURIComponent(email)}`); };
//   return (<AuthShell title="Forgot password" sub="We will email you a reset code.">
//     <form onSubmit={submit}><Field label="Email"><input required type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
//       <button className="btn w-full">Send reset code</button></form></AuthShell>);
// };

// export const Reset = () => {
//   const [q] = useSearchParams(); const nav = useNavigate(); const [f, on] = useForm({ otp: "", newPassword: "" }); const [err, setErr] = useState("");
//   const submit = async (e) => { e.preventDefault(); try { await api("/auth/reset-password", { method: "POST", body: { ...f, email: q.get("email") } }); nav("/login"); } catch (x) { setErr(x.message); } };
//   return (<AuthShell title="Set a new password" sub={`Enter the code sent to ${q.get("email")}.`}>
//     <form onSubmit={submit}><Err msg={err} />
//       <Field label="Reset code"><input required maxLength={6} className="input" value={f.otp} onChange={on("otp")} /></Field>
//       <Field label="New password"><input required type="password" className="input" value={f.newPassword} onChange={on("newPassword")} /></Field>
//       <PasswordMeter value={f.newPassword} /><button className="btn w-full">Update password</button></form></AuthShell>);
// };




import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Briefcase, Car, Eye, EyeOff, User } from "lucide-react";

import {
  AuthShell,
  Err,
  Field,
  PasswordMeter,
  strength,
} from "../components/ui.jsx";
import { api } from "../api.js";
import { useAuth } from "../App.jsx";

/* -------------------------------------------------------------------------- */
/*  Helpers                                                                   */
/* -------------------------------------------------------------------------- */

const ROLES = [
  ["client", "Rider", User],
  ["driver", "Driver", Car],
  ["agent", "Agent", Briefcase],
];

const useForm = (initialState) => {
  const [form, setForm] = useState(initialState);

  const onChange = (key) => (e) =>
    setForm((prev) => ({ ...prev, [key]: e.target.value }));

  return [form, onChange, setForm];
};

/** Password input with a show / hide (eye) toggle. */
const PasswordInput = ({ value, onChange, className = "", ...props }) => {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <input
        required
        type={visible ? "text" : "password"}
        className={`input pr-11 ${className}`}
        value={value}
        onChange={onChange}
        {...props}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Hide password" : "Show password"}
        aria-pressed={visible}
        tabIndex={-1}
        className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 transition-colors hover:text-slate-600"
      >
        {visible ? <EyeOff size={20} /> : <Eye size={20} />}
      </button>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*  Signup                                                                    */
/* -------------------------------------------------------------------------- */

export const Signup = () => {
  const nav = useNavigate();
  const [q] = useSearchParams();

  const [f, on, setForm] = useForm({
    firstName: "",
    lastName: "",
    email: "",
    phoneNumber: "",
    password: "",
    role: "client",
    referralCode: q.get("ref") || "",
  });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setErr("");

    if (strength(f.password) < 5) {
      return setErr("Choose a stronger password");
    }

    setBusy(true);
    try {
      await api("/auth/signup", { method: "POST", body: f });
      nav(`/verify?email=${encodeURIComponent(f.email)}`);
    } catch (x) {
      setErr(x.message);
    }
    setBusy(false);
  };

  return (
    <AuthShell title="Create your account" sub="Takes about two minutes.">
      <form onSubmit={submit}>
        <Err msg={err} />

        {/* Role picker */}
        <div
          className="mb-4 grid grid-cols-3 gap-2"
          role="radiogroup"
          aria-label="Role"
        >
          {ROLES.map(([value, label, Icon]) => (
            <button
              type="button"
              key={value}
              role="radio"
              aria-checked={f.role === value}
              onClick={() => setForm({ ...f, role: value })}
              className={`flex flex-col items-center gap-1 rounded-xl border-2 py-3 text-sm font-bold ${
                f.role === value
                  ? "border-brand-600 bg-brand-50 text-brand-700"
                  : "border-slate-200 text-slate-500"
              }`}
            >
              <Icon size={22} />
              {label}
            </button>
          ))}
        </div>

        {/* Name */}
        <div className="grid grid-cols-2 gap-3">
          <Field label="First name">
            <input
              required
              className="input"
              value={f.firstName}
              onChange={on("firstName")}
            />
          </Field>
          <Field label="Last name">
            <input
              required
              className="input"
              value={f.lastName}
              onChange={on("lastName")}
            />
          </Field>
        </div>

        <Field label="Email">
          <input
            required
            type="email"
            className="input"
            value={f.email}
            onChange={on("email")}
          />
        </Field>

        <Field label="Phone number">
          <input
            required
            inputMode="numeric"
            pattern="\d{11}"
            title="11 digits"
            className="input"
            value={f.phoneNumber}
            onChange={on("phoneNumber")}
          />
        </Field>

        <Field label="Password">
          <PasswordInput value={f.password} onChange={on("password")} />
        </Field>
        <PasswordMeter value={f.password} />

        <Field label="Referral code (optional)">
          <input
            className="input uppercase"
            value={f.referralCode}
            onChange={on("referralCode")}
          />
        </Field>

        <button className="btn w-full" disabled={busy}>
          {busy ? "Creating..." : "Create account"}
        </button>
      </form>

      <p className="mt-5 text-center text-sm text-slate-500">
        Have an account?{" "}
        <Link to="/login" className="font-bold text-brand-700">
          Log in
        </Link>
      </p>
    </AuthShell>
  );
};

/* -------------------------------------------------------------------------- */
/*  Verify email                                                              */
/* -------------------------------------------------------------------------- */

export const Verify = () => {
  const [q] = useSearchParams();
  const email = q.get("email");
  const { login } = useAuth();
  const nav = useNavigate();

  const [otp, setOtp] = useState("");
  const [err, setErr] = useState("");
  const [info, setInfo] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    try {
      const data = await api("/auth/verify-email", {
        method: "POST",
        body: { email, otp },
      });
      login(data);
      nav("/onboarding");
    } catch (x) {
      setErr(x.message);
    }
  };

  const resend = async () => {
    await api("/auth/resend-otp", { method: "POST", body: { email } });
    setInfo("A new code is on its way.");
  };

  return (
    <AuthShell title="Check your email" sub={`We sent a 6-digit code to ${email}.`}>
      <form onSubmit={submit}>
        <Err msg={err} />
        {info && <p className="mb-4 text-sm text-brand-700">{info}</p>}

        <Field label="Verification code">
          <input
            required
            inputMode="numeric"
            maxLength={6}
            className="input text-center text-2xl font-bold tracking-[0.5em]"
            value={otp}
            onChange={(e) => setOtp(e.target.value)}
          />
        </Field>

        <button className="btn w-full">Verify email</button>
      </form>

      <button
        onClick={resend}
        className="mt-4 w-full text-sm font-bold text-brand-700"
      >
        Resend code
      </button>
    </AuthShell>
  );
};

/* -------------------------------------------------------------------------- */
/*  Login                                                                     */
/* -------------------------------------------------------------------------- */

export const Login = () => {
  const { login } = useAuth();
  const nav = useNavigate();
  const [f, on] = useForm({ email: "", password: "" });
  const [err, setErr] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    try {
      const data = await api("/auth/login", { method: "POST", body: f });
      login(data);
      nav(data.user.onboardingComplete ? "/dashboard?tab=overview" : "/onboarding");
    } catch (x) {
      if (x.data?.needsVerification) {
        await api("/auth/resend-otp", {
          method: "POST",
          body: { email: f.email },
        });
        nav(`/verify?email=${encodeURIComponent(f.email)}`);
      } else {
        setErr(x.message);
      }
    }
  };

  return (
    <AuthShell title="Welcome back" sub="Log in to continue.">
      <form onSubmit={submit}>
        <Err msg={err} />

        <Field label="Email">
          <input
            required
            type="email"
            className="input"
            value={f.email}
            onChange={on("email")}
          />
        </Field>

        <Field label="Password">
          <PasswordInput value={f.password} onChange={on("password")} />
        </Field>

        <div className="mb-5 text-right">
          <Link to="/forgot" className="text-sm font-bold text-brand-700">
            Forgot password?
          </Link>
        </div>

        <button className="btn w-full">Log in</button>
      </form>

      <p className="mt-5 text-center text-sm text-slate-500">
        New here?{" "}
        <Link to="/signup" className="font-bold text-brand-700">
          Create an account
        </Link>
      </p>
    </AuthShell>
  );
};

/* -------------------------------------------------------------------------- */
/*  Forgot password                                                           */
/* -------------------------------------------------------------------------- */

export const Forgot = () => {
  const nav = useNavigate();
  const [email, setEmail] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    await api("/auth/forgot-password", { method: "POST", body: { email } });
    nav(`/reset?email=${encodeURIComponent(email)}`);
  };

  return (
    <AuthShell title="Forgot password" sub="We will email you a reset code.">
      <form onSubmit={submit}>
        <Field label="Email">
          <input
            required
            type="email"
            className="input"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </Field>

        <button className="btn w-full">Send reset code</button>
      </form>
    </AuthShell>
  );
};

/* -------------------------------------------------------------------------- */
/*  Reset password                                                            */
/* -------------------------------------------------------------------------- */

export const Reset = () => {
  const [q] = useSearchParams();
  const nav = useNavigate();
  const [f, on] = useForm({ otp: "", newPassword: "" });
  const [err, setErr] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    try {
      await api("/auth/reset-password", {
        method: "POST",
        body: { ...f, email: q.get("email") },
      });
      nav("/login");
    } catch (x) {
      setErr(x.message);
    }
  };

  return (
    <AuthShell title="Set a new password" sub={`Enter the code sent to ${q.get("email")}.`}>
      <form onSubmit={submit}>
        <Err msg={err} />

        <Field label="Reset code">
          <input
            required
            maxLength={6}
            className="input"
            value={f.otp}
            onChange={on("otp")}
          />
        </Field>

        <Field label="New password">
          <PasswordInput value={f.newPassword} onChange={on("newPassword")} />
        </Field>
        <PasswordMeter value={f.newPassword} />

        <button className="btn w-full">Update password</button>
      </form>
    </AuthShell>
  );
};