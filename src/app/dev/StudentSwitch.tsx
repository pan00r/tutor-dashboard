import { useEffect, useState } from "react";
import { useLocation } from "react-router";
import { api } from "../ui/api";

type Entry = { id: string; nickname: string };

/** Development only: jump between your view and any student's. */
export function StudentSwitch() {
  const [students, setStudents] = useState<Entry[]>([]);
  const [current, setCurrent] = useState(() => sessionStorage.getItem("dev-student") ?? "");
  const { pathname } = useLocation();
  // Reload on every page change, so a student you just added shows up.
  useEffect(() => {
    void api<Entry[]>("GET", "/dev/students").then(setStudents, () => {});
  }, [pathname]);

  async function open(id: string) {
    if (id) await api("POST", `/dev/students/${id}`);
    setCurrent(id);
    sessionStorage.setItem("dev-student", id);
    // A full load, so nothing from the other view stays around.
    window.location.assign(id ? "/s" : "/");
  }

  return (
    <select
      aria-label="Ansicht wechseln (nur Entwicklung)" value={pathname === "/s" ? current : ""} onChange={(e) => void open(e.target.value)}
      className="fixed bottom-4 left-4 z-50 min-h-11 max-w-48 rounded-full border border-rule bg-sheet px-3 text-base text-ink"
    >
      <option value="">Ansicht: Tutor</option>
      {pathname === "/s" && !current && <option value="" disabled>Ansicht: Schüler</option>}
      {students.map((s) => <option key={s.id} value={s.id}>Ansicht: {s.nickname}</option>)}
    </select>
  );
}
