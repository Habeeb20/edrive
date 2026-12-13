import { Car, CarFront, Bus, Truck } from "lucide-react";
export const Logo = ({ light }) => (
  <div className={`flex items-center gap-2 text-2xl font-extrabold ${light ? "text-white" : "text-brand-700"}`}>
    <span className={`grid h-9 w-9 place-items-center rounded-xl ${light ? "bg-white text-brand-700" : "bg-brand-600 text-white"}`}><CarFront size={20} /></span>eDrive
  </div>);
export const AuthShell = ({ title, sub, children }) => (
  <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
    <aside className="relative hidden flex-col justify-between overflow-hidden bg-brand-900 p-12 text-white lg:flex">
      <Logo light />
      <div>
        <h2 className="max-w-md text-5xl font-extrabold leading-[1.05]">Get there. Get paid. Get rewarded.</h2>
        <p className="mt-4 max-w-sm text-brand-100">Book rides, drive for income, or onboard drivers as an agent, all from one account.</p>
      </div>
      <div className="relative h-24">
        <div className="absolute bottom-3 left-0 right-0 road" />
        <div className="absolute bottom-4 left-0 flex animate-drive gap-24 text-white"><Car size={44} /><Bus size={48} /><Truck size={46} /></div>
      </div>
    </aside>
    <main className="flex items-center justify-center p-6"><div className="w-full max-w-md">
      <div className="mb-8 lg:hidden"><Logo /></div>
      <h1 className="text-3xl font-extrabold text-slate-900">{title}</h1>
      <p className="mb-6 mt-1 text-slate-500">{sub}</p>{children}
    </div></main>
  </div>);
export const Field = ({ label, children }) => <label className="mb-4 block"><span className="mb-1.5 block text-sm font-semibold text-slate-700">{label}</span>{children}</label>;
export const Err = ({ msg }) => msg ? <p role="alert" className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{msg}</p> : null;
export const strength = (p) => [/.{8,}/, /[a-z]/, /[A-Z]/, /\d/, /[^\w\s]/].filter((r) => r.test(p)).length;
export const PasswordMeter = ({ value }) => {
  const s = strength(value), labels = ["Too short", "Weak", "Fair", "Good", "Strong", "Strong"];
  return value ? (<div className="-mt-2 mb-4">
    <div className="flex gap-1">{[1, 2, 3, 4, 5].map((i) => <div key={i} className={`h-1.5 flex-1 rounded-full ${i <= s ? (s < 3 ? "bg-red-400" : s < 5 ? "bg-amber-400" : "bg-brand-500") : "bg-slate-200"}`} />)}</div>
    <p className="mt-1 text-xs text-slate-500">{labels[s]}: use 8+ characters with upper, lower, number and symbol</p></div>) : null;
};
