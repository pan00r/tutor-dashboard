// PROTOTYPE for issue #1, delete after the choice. Serves only the invented data in data.ts: no worker, no database.
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  root: fileURLToPath(new URL("../..", import.meta.url)),
  cacheDir: "node_modules/.vite-prototype",
  plugins: [react(), tailwindcss()],
  server: {
    port: 5180, strictPort: true, open: false,
    // With --host the project folder is visible in the home network, so secrets and local data stay blocked.
    fs: { deny: [".env", ".env.*", "*.{crt,pem}", "**/.git/**", ".dev.vars", ".dev.vars.*", "**/.wrangler/**"] },
  },
});
