import express from "express";
import cookieParser from "cookie-parser";
import { existsSync } from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { SessionStore } from "./sessions.js";
import { isAllowed } from "./allowlist.js";

const COOKIE = "mi_admin_sid";
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
// Request headers forwarded to the app backend. Cookies and the browser's
// own Authorization header are never forwarded.
const FORWARD_REQUEST_HEADERS = ["content-type", "content-length", "accept"];
// Response headers passed back to the browser.
const FORWARD_RESPONSE_HEADERS = ["content-type", "content-disposition", "cache-control"];

export function createApp(config, { fetchImpl = fetch } = {}) {
  const sessions = new SessionStore(config.sessionTtlMs);
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", config.trustProxy);
  app.use(cookieParser());

  const backendOrigin = new URL(config.appBackendUrl).origin;
  app.use((req, res, next) => {
    res.set({
      "X-Frame-Options": "DENY",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "same-origin",
      "Content-Security-Policy": [
        "default-src 'self'",
        `img-src 'self' data: blob: https: ${backendOrigin}`,
        "style-src 'self' 'unsafe-inline'",
        "script-src 'self'",
        "connect-src 'self'",
        "frame-ancestors 'none'",
        "base-uri 'none'",
        "form-action 'self'",
      ].join("; "),
    });
    next();
  });

  const cookieOptions = {
    httpOnly: true,
    sameSite: "strict",
    secure: config.cookieSecure,
    path: "/",
    maxAge: config.sessionTtlMs,
  };

  const currentSession = (req) => sessions.get(req.cookies?.[COOKIE]);

  // ── Auth ──────────────────────────────────────────────────────────────
  app.post("/api/auth/login", express.json({ limit: "4kb" }), async (req, res) => {
    const { username, password } = req.body || {};
    if (typeof username !== "string" || typeof password !== "string" || !username || !password) {
      return res.status(400).json({ message: "Enter your username and password." });
    }
    try {
      const upstream = await fetchImpl(`${config.appBackendUrl}/api/v1/admin/login`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": req.ip },
        body: JSON.stringify({ username, password }),
      });
      const body = await upstream.json().catch(() => ({}));
      if (!upstream.ok || !body?.data?.token) {
        return res.status(upstream.status === 429 ? 429 : 401).json({
          message: body?.message || "Sign-in failed.",
        });
      }
      const { id, csrf } = sessions.create({ token: body.data.token, username: body.data.username || username });
      res.cookie(COOKIE, id, cookieOptions);
      return res.json({ username: body.data.username || username, csrf });
    } catch {
      return res.status(502).json({ message: "The app backend is unreachable. Try again shortly." });
    }
  });

  app.get("/api/auth/session", (req, res) => {
    const session = currentSession(req);
    if (!session) return res.status(401).json({ message: "Not signed in" });
    res.set("Cache-Control", "no-store");
    return res.json({ username: session.username, csrf: session.csrf, backendUrl: config.appBackendUrl });
  });

  app.post("/api/auth/logout", (req, res) => {
    const id = req.cookies?.[COOKIE];
    const session = sessions.get(id);
    if (session && req.get("x-csrf-token") !== session.csrf) {
      return res.status(403).json({ message: "Invalid request" });
    }
    sessions.destroy(id);
    res.clearCookie(COOKIE, { ...cookieOptions, maxAge: undefined });
    return res.json({ ok: true });
  });

  // ── Proxy to the app backend ─────────────────────────────────────────
  app.all("/api/app/*", async (req, res) => {
    const session = currentSession(req);
    if (!session) return res.status(401).json({ message: "Your session has ended. Sign in again." });

    const target = req.originalUrl.slice("/api/app/".length);
    const targetPath = target.split("?")[0];
    if (!isAllowed(req.method, targetPath)) {
      return res.status(403).json({ message: "This action is not available in the admin panel." });
    }
    if (!SAFE_METHODS.has(req.method) && req.get("x-csrf-token") !== session.csrf) {
      return res.status(403).json({ message: "Invalid request token. Reload the page and try again." });
    }

    const headers = { authorization: `Bearer ${session.token}`, "x-forwarded-for": req.ip };
    for (const name of FORWARD_REQUEST_HEADERS) {
      const value = req.get(name);
      if (value) headers[name] = value;
    }
    const hasBody = !SAFE_METHODS.has(req.method) && req.get("content-length") !== "0";

    try {
      const upstream = await fetchImpl(`${config.appBackendUrl}/api/v1/${target}`, {
        method: req.method,
        headers,
        body: hasBody ? req : undefined,
        duplex: hasBody ? "half" : undefined,
        redirect: "manual",
      });
      if (upstream.status === 401) sessions.destroy(req.cookies?.[COOKIE]);
      res.status(upstream.status);
      for (const name of FORWARD_RESPONSE_HEADERS) {
        const value = upstream.headers.get(name);
        if (value) res.set(name, value);
      }
      if (!upstream.body) return res.end();
      Readable.fromWeb(upstream.body).pipe(res);
    } catch {
      if (!res.headersSent) res.status(502).json({ message: "The app backend is unreachable. Try again shortly." });
    }
  });

  app.all("/api/*", (req, res) => res.status(404).json({ message: "Not found" }));

  // ── Frontend ──────────────────────────────────────────────────────────
  if (existsSync(config.frontendDist)) {
    app.use(express.static(config.frontendDist, { index: false, maxAge: "1h" }));
    app.get("*", (req, res) => {
      res.set("Cache-Control", "no-store");
      res.sendFile(path.join(config.frontendDist, "index.html"));
    });
  }

  return app;
}
