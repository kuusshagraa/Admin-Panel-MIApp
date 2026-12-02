import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The app backend serves this site at /admin-panel and its API at /admin-panel/api.
// In development, /admin-panel/api is forwarded to a local app backend
// (APP_BACKEND_URL, default http://localhost:5000). To host the site at a
// domain root instead, build with VITE_BASE=/ (and VITE_ADMIN_API_URL).
export default defineConfig({
  base: process.env.VITE_BASE || "/admin-panel/",
  plugins: [react()],
  server: {
    port: 5174,
    proxy: {
      "/admin-panel/api": { target: process.env.APP_BACKEND_URL || "http://localhost:5000", changeOrigin: false },
    },
  },
  build: { outDir: "dist", sourcemap: false },
});
