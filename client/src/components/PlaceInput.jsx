// client/src/components/PlaceInput.jsx : address box with Google suggestions.
// Waits 400 ms, needs 3+ characters, and uses one session token per search = the fewest billable Google calls.
import { useEffect, useRef, useState } from "react";
import { api } from "../api.js";
import { Field } from "./ui.jsx";

export default function PlaceInput({ value, onChange, bias, label }) {
  const [text, setText] = useState("");
  const [list, setList] = useState([]);
  const session = useRef(crypto.randomUUID());
  const timer = useRef();

  useEffect(() => { setText(value?.address || ""); }, [value?.address]);

  const type = (e) => {
    const v = e.target.value;
    setText(v);
    onChange({ address: v }); // typing again clears the chosen coordinates
    clearTimeout(timer.current);
    if (v.trim().length < 3) return setList([]);
    timer.current = setTimeout(async () => {
      const q = `/geo/autocomplete?q=${encodeURIComponent(v)}&session=${session.current}${bias?.lat ? `&lat=${bias.lat}&lng=${bias.lng}` : ""}`;
      try { setList((await api(q)).suggestions); } catch { setList([]); }
    }, 400);
  };
  const pick = async (s) => {
    setList([]);
    const place = await api(`/geo/place/${s.placeId}?session=${session.current}`);
    session.current = crypto.randomUUID();
    onChange(place);
  };

  return (
    <div className="relative">
      <Field label={label}><input className="input" value={text} onChange={type} autoComplete="off" /></Field>
      {list.length > 0 && (
        <ul className="absolute z-20 -mt-3 w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
          {list.map((s) => (
            <li key={s.placeId}><button type="button" onClick={() => pick(s)} className="block w-full px-4 py-2.5 text-left text-sm hover:bg-brand-50">{s.text}</button></li>
          ))}
        </ul>
      )}
    </div>
  );
}