import { cloudflare } from "@cloudflare/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// E2E_STATE keeps browser tests away from your real local data.
const state = process.env.E2E_STATE;

export default defineConfig({
  plugins: [react(), tailwindcss(), cloudflare(state ? { persistState: { path: state } } : {})],
  server: { port: Number(process.env.PORT ?? 5173), strictPort: true },
});
