import { useEffect, useState } from "react";
import { Copy, Gift, ShieldCheck, Camera, Car } from "lucide-react";
import { api } from "../api.js";
import { useAuth } from "../App.jsx";
import BookRide from "./BookRide.jsx";
import Profile from "./Profile.jsx";
import { Card, Empty } from "../components/shared.jsx";
import DriveConsole from "./DriverConsole.jsx";
import RideHistory from "./RideHistory.jsx";
import Rentals from "./Rental.jsx";
import MyTrucks from "./MyTrucks.jsx";
import TruckBrowse from "./TruckBrowse.jsx";
import AdminTrucks from "./admin/AdminTrucks.jsx";
export { Profile };

/* ---------- Overview ---------- */

const GREETINGS = {
  client: "Where are you headed today?",
  driver: "Ready to pick up your next rider?",
  agent: "Here is your network at a glance.",
  admin: "Platform overview.",
};

export const Overview = () => {
  const { user } = useAuth();

  return (
    <div className="space-y-6">
      <div className="relative overflow-hidden rounded-3xl bg-brand-900 p-8 text-white">
        <Car
          size={140}
          className="absolute -bottom-6 -right-6 text-brand-700/60"
        />
        <h2 className="text-3xl font-extrabold">Hi {user.firstName}</h2>
        <p className="mt-1 text-brand-100">{GREETINGS[user.role]}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card title="Loyalty points" icon={Gift}>
          <p className="text-3xl font-extrabold text-brand-700">
            {user.loyaltyPoints}
          </p>
        </Card>

        <Card title="Account" icon={ShieldCheck}>
          <p className="text-sm text-slate-600">
            {user.role === "driver"
              ? user.verified
                ? "Verified driver"
                : "Verification pending"
              : "Email verified"}
          </p>
        </Card>

        <Card title="Face check" icon={Camera}>
          <p className="text-sm text-slate-600">
            {user.livenessVerified
              ? "Completed"
              : "Not done yet. Do it in Profile."}
          </p>
        </Card>
      </div>
    </div>
  );
};

/* ---------- Tabs ---------- */

export const Rides = () => <RideHistory />;

export const Drive = () => <DriveConsole />;

export const Rental = () => <Rentals />;
export const Trucks = () => <MyTrucks />;
export const Admintrucks = () => <AdminTrucks />;
export const browseTrucks = () => <TruckBrowse />;


export const Book = () => <BookRide />;
export const GetaDriver = () => <BookRide />;

export const Trips = () => <RideHistory />;


export const Drivers = () => (
  <Empty
    icon={Car}
    title="No drivers onboarded"
    text="Share your referral link to bring drivers in."
  />
);

/* ---------- Referrals ---------- */

export const Referrals = () => {
  const [d, setD] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    api("/users/referrals").then(setD);
  }, []);

  if (!d) return null;

  const link = `${location.origin}/signup?ref=${d.referralCode}`;

  const copyLink = () => {
    navigator.clipboard.writeText(link);
    setCopied(true);
  };

  return (
    <div className="space-y-6">
      <Card title="Invite friends, earn points" icon={Gift}>
        <p className="mb-3 text-sm text-slate-500">
          You earn points when someone you invite verifies their email.
        </p>

        <div className="flex gap-2">
          <input readOnly value={link} className="input" />
          <button className="btn" onClick={copyLink}>
            <Copy size={16} />
            {copied ? "Copied" : "Copy"}
          </button>
        </div>

        <p className="mt-4 text-sm">
          Code <b>{d.referralCode}</b> ·{" "}
          <b className="text-brand-700">{d.loyaltyPoints}</b> points
        </p>
      </Card>

      <Card title={`People you referred (${d.referred.length})`}>
        {d.referred.length ? (
          d.referred.map((p) => (
            <p key={p._id} className="border-b border-slate-100 py-2 text-sm">
              {p.firstName} {p.lastName}{" "}
              <span className="text-slate-400">({p.role})</span>
            </p>
          ))
        ) : (
          <p className="text-sm text-slate-500">No one yet.</p>
        )}
      </Card>
    </div>
  );
};

/* ---------- Admin: Users ---------- */

export const Users = () => {
  const [u, setU] = useState([]);

  const load = () => api("/users").then((d) => setU(d.users));

  useEffect(() => {
    load();
  }, []);

  const toggleVerify = (x) =>
    api(`/users/${x._id}/verify`, {
      method: "PATCH",
      body: { verified: !x.verified },
    }).then(load);

  return (
    <Card title="All users">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <tbody>
            {u.map((x) => (
              <tr key={x._id} className="border-b border-slate-100">
                <td className="py-2">
                  {x.firstName} {x.lastName}
                </td>
                <td>{x.role}</td>
                <td>{x.email}</td>
                <td className="text-right">
                  {x.role === "driver" && (
                    <button
                      className="font-bold text-brand-700"
                      onClick={() => toggleVerify(x)}
                    >
                      {x.verified ? "Unverify" : "Verify"}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
};