import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router";
import { Toaster } from "sonner";
import { Loading } from "./ui/kit";
import "./ui/styles.css";
import "./ui/mode";

const TutorApp = lazy(() => import("./tutor/TutorApp"));
const StudentApp = lazy(() => import("./student/StudentApp"));

// Development only. Builds drop it, so it never reaches students.
const Toolbar = import.meta.env.DEV && !import.meta.env.VITE_NO_TOOLBAR ? lazy(() => import("./dev/Toolbar")) : null;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <Suspense fallback={<Loading />}>
        <Routes>
          <Route path="/s" element={<StudentApp />} />
          <Route path="/*" element={<TutorApp />} />
        </Routes>
      </Suspense>
      {Toolbar && <Suspense fallback={null}><Toolbar /></Suspense>}
    </BrowserRouter>
    <Toaster position="bottom-center" toastOptions={{ style: { fontFamily: "var(--font-sans)", fontSize: "1rem", background: "var(--color-sheet)", color: "var(--color-ink)", borderRadius: "10px", border: "1px solid var(--color-rule)" } }} />
  </StrictMode>,
);
