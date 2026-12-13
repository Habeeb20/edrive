export const Card = ({ title, children, icon: I }) => (
  <section className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
    <h3 className="mb-4 flex items-center gap-2 font-bold text-slate-900">
      {I && <I size={18} className="text-brand-600" />}
      {title}
    </h3>
    {children}
  </section>
);

export const Empty = ({ icon: I, title, text }) => (
  <div className="grid place-items-center rounded-2xl border-2 border-dashed border-brand-200 bg-brand-50/50 px-6 py-16 text-center">
    <I size={40} className="mb-3 text-brand-600" />
    <p className="font-bold text-slate-900">{title}</p>
    <p className="max-w-xs text-sm text-slate-500">{text}</p>
  </div>
);