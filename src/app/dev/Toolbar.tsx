import { Agentation } from "agentation";
import { useEffect } from "react";
import { StudentSwitch } from "./StudentSwitch";

/**
 * Agentation saves the full page address with every note. Student links carry their secret behind the #,
 * so it moves to where StudentApp looks for it and leaves the address before a note can be written.
 */
function hideToken() {
  if (window.location.pathname !== "/s" || !window.location.hash) return;
  localStorage.setItem("nachhilfe-link", window.location.hash.slice(1));
  window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
}
hideToken();

/** Development only: click an element, write a note, and the coding agent can read it. */
export default function Toolbar() {
  useEffect(() => {
    window.addEventListener("hashchange", hideToken);
    return () => window.removeEventListener("hashchange", hideToken);
  }, []);
  return (
    <>
      <StudentSwitch />
      <Agentation endpoint="http://localhost:4747" appName="Nachhilfe" />
    </>
  );
}
