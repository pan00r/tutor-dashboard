import { useId } from "react";
import { THEMES, type Theme } from "../../shared/schemas";
import { Modal } from "../ui/kit";
import { setMode, useMode } from "../ui/mode";

const NAMES: Record<Theme, string> = { blau: "Blau", tuerkis: "Türkis", gruen: "Grün", orange: "Orange", rot: "Rot", pink: "Pink", lila: "Lila", grau: "Grau" };

/** Changes show at once on the page behind the dialog. The colour is saved for the student, light or dark for the device. */
export function Look({ theme, onTheme, onClose }: { theme: Theme; onTheme: (t: Theme) => void; onClose: () => void }) {
  const mode = useMode();
  const name = useId();
  return (
    <Modal title="Aussehen" onClose={onClose}>
      <fieldset>
        <legend className="mb-2 font-medium">Deine Farbe</legend>
        <div className="k-colors">
          {THEMES.map((t) => (
            <label key={t} data-theme={t}>
              <input type="radio" name={`${name}-theme`} className="sr-only" checked={theme === t} onChange={() => onTheme(t)} />
              <i aria-hidden><svg viewBox="0 0 16 16" className="icon"><path d="M3.500 8.500l3 3 6-7" /></svg></i>
              {NAMES[t]}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="mt-6">
        <legend className="mb-2 font-medium">Helligkeit</legend>
        <div className="flex gap-1 rounded-lg bg-track p-1">
          {([["light", "Hell"], ["dark", "Dunkel"]] as const).map(([value, label]) => (
            <label key={value} className="pick flex-1 text-center">
              <input type="radio" name={`${name}-mode`} className="sr-only" checked={mode === value} onChange={() => setMode(value)} />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="mt-6 text-right"><button type="button" className="btn btn-main" onClick={onClose}>Fertig</button></div>
    </Modal>
  );
}
