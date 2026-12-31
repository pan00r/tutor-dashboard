import { useId, useState, type KeyboardEvent, type ReactNode } from "react";
import { addDays } from "../../shared/time";
import { formatDay } from "./format";

const monthName = new Intl.DateTimeFormat("de-DE", { month: "long", year: "numeric", timeZone: "UTC" });
const fullDay = new Intl.DateTimeFormat("de-DE", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const asDate = (day: string) => new Date(`${day}T00:00:00Z`);
const shiftMonth = (month: string, n: number) => {
  const d = asDate(`${month}-01`);
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 7);
};

/** A button showing the value; tapping it opens the choices right below. */
function Picker({ label, text, empty, children }: { label: string; text: string; empty: boolean; children: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const close = () => {
    setOpen(false);
    document.getElementById(`${id}-value`)?.focus();
  };
  return (
    <div
      className="min-w-0"
      // Escape closes the choices first, not the dialog around them.
      onKeyDown={(e) => { if (open && e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); } }}
    >
      <span id={`${id}-label`} className="mb-1 block font-semibold">{label}</span>
      <button
        type="button" id={`${id}-value`} className="field value" aria-labelledby={`${id}-label ${id}-value`}
        aria-expanded={open} data-empty={empty ? "" : undefined} onClick={() => setOpen(!open)}
      >
        {text}
        <svg viewBox="0 0 16 16" className="icon" aria-hidden><path d={open ? "M3 10l5-5 5 5" : "M3 6l5 5 5-5"} /></svg>
      </button>
      {open && <div className="picker" role="group" aria-labelledby={`${id}-label`}>{children(close)}</div>}
    </div>
  );
}

/** Arrow keys move through the cells; up and down jump a row. */
function arrows(e: KeyboardEvent<HTMLDivElement>, cols: number) {
  const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols, ArrowDown: cols }[e.key];
  if (!step) return;
  e.preventDefault();
  const cells = [...e.currentTarget.querySelectorAll("button")];
  cells[cells.indexOf(document.activeElement as HTMLButtonElement) + step]?.focus();
}

export function DateField({ label, value, onChange, today, min }: { label: string; value: string; onChange: (day: string) => void; today: string; min?: string }) {
  return (
    <Picker label={label} text={value ? formatDay(value, today) : "Tag wählen"} empty={!value}>
      {(close) => <Calendar value={value} today={today} min={min} onPick={(day) => { onChange(day); close(); }} />}
    </Picker>
  );
}

function Calendar({ value, today, min, onPick }: { value: string; today: string; min?: string; onPick: (day: string) => void }) {
  const [month, setMonth] = useState((value || today).slice(0, 7));
  const first = `${month}-01`;
  const lead = (asDate(first).getUTCDay() + 6) % 7;
  const length = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 0)).getUTCDate();
  const arrow = (n: number, name: string, path: string) => (
    <button type="button" className="btn btn-quiet btn-icon" aria-label={name} disabled={n < 0 && !!min && month <= min.slice(0, 7)} onClick={() => setMonth(shiftMonth(month, n))}>
      <svg viewBox="0 0 16 16" className="icon" aria-hidden><path d={path} /></svg>
    </button>
  );
  return (
    <>
      <div className="mb-1 flex items-center justify-between">
        {arrow(-1, "Voriger Monat", "M10 3L5 8l5 5")}
        <strong className="font-semibold" aria-live="polite">{monthName.format(asDate(first))}</strong>
        {arrow(1, "Nächster Monat", "M6 3l5 5-5 5")}
      </div>
      <div aria-hidden className="cells text-center text-sm text-soft [--cols:7]">
        {["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].map((d) => <span key={d}>{d}</span>)}
      </div>
      <div className="cells [--cols:7]" onKeyDown={(e) => arrows(e, 7)}>
        {Array.from({ length: lead }, (_, i) => <span key={i} />)}
        {Array.from({ length }, (_, i) => {
          const day = addDays(first, i);
          return (
            <button
              key={day} type="button" className="cell" data-day={day} aria-label={fullDay.format(asDate(day))} aria-pressed={day === value}
              data-today={day === today ? "" : undefined} disabled={!!min && day < min} onClick={() => onPick(day)}
            >{i + 1}</button>
          );
        })}
      </div>
    </>
  );
}

const HOURS = Array.from({ length: 14 }, (_, i) => String(i + 8).padStart(2, "0"));
const MINUTES = ["00", "15", "30", "45"];

/** Hour first, then the minute, which closes the choices. */
export function TimeField({ label, value, onChange }: { label: string; value: string; onChange: (time: string) => void }) {
  const [hour, minute] = value ? value.split(":") : [];
  return (
    <Picker label={label} text={value ? `${value} Uhr` : "Ohne Uhrzeit"} empty={!value}>
      {(close) => (
        <>
          <p className="mb-1 text-sm text-soft">Stunde</p>
          <div className="cells [--cols:5]" role="group" aria-label="Stunde" onKeyDown={(e) => arrows(e, 5)}>
            {HOURS.map((h) => <button key={h} type="button" className="cell" aria-pressed={h === hour} onClick={() => onChange(`${h}:${minute ?? "00"}`)}>{h}</button>)}
          </div>
          <p className="mt-3 mb-1 text-sm text-soft">Minute</p>
          <div className="cells [--cols:4]" role="group" aria-label="Minute" onKeyDown={(e) => arrows(e, 4)}>
            {MINUTES.map((m) => <button key={m} type="button" className="cell" aria-pressed={m === minute} disabled={!hour} onClick={() => { onChange(`${hour}:${m}`); close(); }}>:{m}</button>)}
          </div>
          {value && <button type="button" className="btn btn-quiet mt-2 w-full" onClick={() => { onChange(""); close(); }}>Ohne Uhrzeit</button>}
        </>
      )}
    </Picker>
  );
}
