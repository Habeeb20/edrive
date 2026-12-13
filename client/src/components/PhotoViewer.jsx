// client/src/components/PhotoViewer.jsx : a photo that opens full-size when clicked
import { useEffect, useState } from "react";
import { X } from "lucide-react";

/**
 * Renders `src` as a clickable thumbnail (use `className` for size and shape).
 * With no `src` it renders `children` (e.g. the person's initial) and is not clickable.
 */
export function ZoomPhoto({ src, alt = "", caption, className = "", children }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!src) return <div className={`grid place-items-center ${className}`}>{children}</div>;

  return (
    <>
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); setOpen(true); }}
        aria-label={`View photo of ${alt || "this person"}`}
        title="Click to enlarge"
        className={`cursor-zoom-in overflow-hidden focus-visible:ring-4 focus-visible:ring-brand-200 ${className}`}
      >
        <img src={src} alt="" className="h-full w-full object-cover" />
      </button>

      {open && (
        <div className="fixed inset-0 z-[60] grid place-items-center bg-black/85 p-4" role="dialog" aria-modal="true" aria-label={alt} onClick={() => setOpen(false)}>
          <button type="button" onClick={() => setOpen(false)} aria-label="Close photo" className="absolute right-4 top-4 rounded-full bg-white/15 p-2 text-white hover:bg-white/25">
            <X size={20} />
          </button>
          <figure onClick={(e) => e.stopPropagation()} className="max-w-full">
            <img src={src} alt={alt} className="max-h-[80vh] max-w-full rounded-2xl object-contain shadow-2xl" />
            {caption && <figcaption className="mt-3 text-center text-sm font-semibold text-white">{caption}</figcaption>}
          </figure>
        </div>
      )}
    </>
  );
}