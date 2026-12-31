/* global window */
// Runs before the first paint, so a dark page never flashes white. It is a file because the
// content security policy blocks inline scripts. src/app/ui/mode.tsx takes over from here.
(function () {
  var saved = null;
  try { saved = window.localStorage.getItem("mode"); } catch { /* storage is blocked */ }
  var dark = saved ? saved === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
  window.document.documentElement.dataset.mode = dark ? "dark" : "light";
})();
