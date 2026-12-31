import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { RATING_LABELS, type Rating } from "../../shared/schemas";

/** A topic title on the colour of the compartment it sits in. */
export function Marked({ title, rating }: { title: string; rating: Rating | null }) {
  return <span className="tag" data-rating={rating ?? undefined}><Rich text={title} />{rating && <span className="sr-only">, {RATING_LABELS[rating]}</span>}</span>;
}

/** Text with $formulas$. KaTeX is only downloaded when a formula is present. */
export function Rich({ text }: { text: string }) {
  const parts = text.split(/(\$[^$\n]+\$)/g);
  return <>{parts.map((part, i) => (i % 2 ? <Formula key={i} source={part.slice(1, -1)} /> : part))}</>;
}

function Formula({ source }: { source: string }) {
  const [html, setHtml] = useState<string>();
  useEffect(() => {
    let live = true;
    void Promise.all([import("katex"), import("katex/dist/katex.min.css")]).then(([katex]) => {
      if (live) setHtml(katex.default.renderToString(source, { throwOnError: false, trust: false }));
    });
    return () => { live = false; };
  }, [source]);
  // KaTeX escapes its input; with trust off it cannot emit links or raw HTML.
  return html ? <span dangerouslySetInnerHTML={{ __html: html }} /> : <span>{source}</span>;
}

export function RatingPicker({ label, value, onChange }: { label: string; value: Rating | null; onChange: (r: Rating) => void }) {
  const name = useId();
  return (
    <fieldset className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <legend className="sr-only">{label}</legend>
      <div className="flex gap-1 rounded-lg bg-track p-1">
        {([1, 2, 3] as const).map((r) => (
          <label key={r} data-rating={r} className="pick">
            <input type="radio" className="sr-only" name={name} checked={value === r} onChange={() => onChange(r)} />
            {RATING_LABELS[r]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block font-semibold">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-base text-soft">{hint}</span>}
    </label>
  );
}

function fadeOut(dialog: HTMLDialogElement) {
  const ghost = document.createElement("div");
  ghost.className = "modal-ghost";
  ghost.inert = true;
  // Outside the page it would lose the colour of the student it belongs to.
  const theme = dialog.closest<HTMLElement>("[data-theme]")?.dataset.theme;
  if (theme) ghost.dataset.theme = theme;
  const copy = document.createElement("div");
  copy.className = dialog.className;
  dialog.childNodes.forEach((n) => copy.appendChild(n.cloneNode(true)));
  copy.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"));
  ghost.appendChild(copy);
  document.body.appendChild(ghost);
  setTimeout(() => ghost.remove(), 160);
}

export function Modal({ title, onClose, children, className = "" }: { title: string; onClose: () => void; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current!;
    if (!dialog.open) dialog.showModal();
    return () => {
      dialog.close();
      // React removes the dialog at once, so a copy fades out in its place.
      queueMicrotask(() => { if (!dialog.isConnected) fadeOut(dialog); });
    };
  }, []);
  return (
    <dialog ref={ref} className={`modal ${className}`} aria-labelledby={titleId} onCancel={(e) => { e.preventDefault(); onClose(); }}>
      <h2 id={titleId} className="title mb-3 text-2xl">{title}</h2>
      {children}
    </dialog>
  );
}

export function Confirm({ title, text, action, busy, onConfirm, onClose }: {
  title: string; text: string; action: string; busy?: boolean; onConfirm: () => void; onClose: () => void;
}) {
  return (
    <Modal title={title} onClose={onClose}>
      <p>{text}</p>
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <button type="button" className="btn btn-line" onClick={onClose}>Abbrechen</button>
        <button type="button" className="btn btn-alert" disabled={busy} onClick={onConfirm}>{action}</button>
      </div>
    </Modal>
  );
}

export function Photos({ ids, base }: { ids: string[]; base: "/api/tutor/photos" | "/api/student/photos" }) {
  const [open, setOpen] = useState<string>();
  if (!ids.length) return null;
  return (
    <div className="mt-2 flex flex-wrap gap-2">
      {ids.map((id, i) => (
        <button key={id} type="button" onClick={() => setOpen(id)} aria-label={`Foto ${i + 1} vergrößern`}>
          <img src={`${base}/${id}`} alt="" width={80} height={80} className="size-20 rounded-lg object-cover" />
        </button>
      ))}
      {open && (
        <Modal title="Foto" onClose={() => setOpen(undefined)}>
          <img src={`${base}/${open}`} alt="Foto zum Wunsch" className="max-h-[65dvh] w-full object-contain" />
          <div className="mt-4 text-right"><button type="button" className="btn btn-line" onClick={() => setOpen(undefined)}>Schließen</button></div>
        </Modal>
      )}
    </div>
  );
}

export function Loading({ error, retry }: { error?: string; retry?: () => void }) {
  if (!error) return <p className="loading p-6" role="status">Wird geladen …</p>;
  return (
    <div className="p-6" role="alert">
      <p className="mb-3">{error}</p>
      {retry && <button type="button" className="btn btn-line" onClick={retry}>Noch einmal laden</button>}
    </div>
  );
}
