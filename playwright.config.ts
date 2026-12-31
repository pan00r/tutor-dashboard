import { defineConfig, devices } from "@playwright/test";

// Runs on its own port with its own throwaway database, never on your real local data.
const state = ".wrangler/e2e";

export default defineConfig({
  testDir: "e2e",
  workers: 1,
  timeout: 45_000,
  use: { baseURL: "http://localhost:5199", ...devices["Desktop Chrome"], locale: "de-DE", timezoneId: "Europe/Berlin" },
  webServer: {
    command: `rm -rf ${state} && node scripts/init-local.mjs && npx wrangler d1 migrations apply DB --local --persist-to ${state} && npx vite`,
    env: { E2E_STATE: state, PORT: "5199", CI: "1", VITE_NO_TOOLBAR: "1" },
    port: 5199,
    reuseExistingServer: false,
  },
});
