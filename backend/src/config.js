import "dotenv/config";
import { fileURLToPath } from "node:url";

const env = process.env;

export const config = {
  port: Number(env.PORT || 4100),
  // Base URL of the Mood Indigo app backend (app_backend), without /api/v1.
  appBackendUrl: (env.APP_BACKEND_URL || "http://localhost:5000").replace(/\/+$/, ""),
  // Served when present: the Vite build of ../frontend.
  frontendDist: env.FRONTEND_DIST || fileURLToPath(new URL("../../frontend/dist", import.meta.url)),
  // Cookies need HTTPS in production. Only an explicit "false" relaxes it,
  // for local development over http://localhost.
  cookieSecure: String(env.COOKIE_SECURE ?? "true").toLowerCase() !== "false",
  // Admin sessions end with the upstream admin token (8 hours).
  sessionTtlMs: Number(env.SESSION_TTL_MINUTES || 480) * 60 * 1000,
  // Reverse proxies in front of the gateway (for the client IP used by the
  // app backend's login lockout).
  trustProxy: Number(env.TRUST_PROXY ?? 1),
};
