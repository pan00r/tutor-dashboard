import type { CSSProperties } from "react";
import { RATING_LABELS, type StudentHome } from "../../shared/schemas";
import { api, useAction } from "../ui/api";
import { Modal, Rich } from "../ui/kit";

// Fixed positions keep the burst balanced and the render pure.
const PIECES = Array.from({ length: 24 }, (_, i) => {
  const angle = (i / 24) * Math.PI * 2;
  const reach = 130 + (i % 4) * 40;
  return {
    "--x": `${Math.round(Math.cos(angle) * reach)}px`, "--y": `${Math.round(Math.sin(angle) * reach * 0.8 + 30)}px`,
    "--turn": `${(i % 2 ? 1 : -1) * (90 + i * 14)}deg`, "--delay": `${620 + (i % 3) * 40}ms`,
    background: ["var(--color-accent)", "#f2c14e", "#ee9a80", "#7cc79b"][i % 4],
  } as CSSProperties;
});

/** Each card lands, then gets its stamp. Seen once per rating, so this is where the motion is spent. */
export function Celebration({ home, reload }: { home: StudentHome; reload: () => Promise<void> }) {
  const { busy, run } = useAction();
  const steps = home.celebrations.flatMap((c) => {
    const topic = home.topics.find((t) => t.id === c.topicId);
    return topic ? [{ ...c, title: topic.title }] : [];
  });
  const solid = steps.some((s) => s.rating === 3);
  const close = () => void run(async () => {
    await api("POST", "/student/celebrations/seen", { ids: home.celebrations.map((c) => c.id) });
    await reload();
  });
  return (
    <Modal title={solid ? "Das sitzt!" : "Es wird!"} onClose={close} className="k-party">
      {PIECES.map((style, i) => <span key={i} aria-hidden className="k-confetti" style={style} />)}
      <ul>
        {steps.map((s, i) => (
          <li key={s.id} style={{ "--wait": `${120 + Math.min(i, 5) * 80}ms` } as CSSProperties}>
            <p><Rich text={s.title} /></p>
            <span className="k-stamp" data-rating={s.rating}>{RATING_LABELS[s.rating]}</span>
          </li>
        ))}
      </ul>
      <p className="mx-auto max-w-xs">{solid ? "Dafür hast du gearbeitet, und man merkt es." : "Du bist einen Schritt weiter als beim letzten Mal."}</p>
      <button type="button" className="btn btn-main mt-6 min-w-40" disabled={busy} onClick={close}>Weiter</button>
    </Modal>
  );
}
