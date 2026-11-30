import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { createApp } from "../src/app.js";
import { isAllowed } from "../src/allowlist.js";

const listen = (app) =>
  new Promise((resolve) => {
    const server = app.listen(0, "127.0.0.1", () => resolve(server));
  });
const urlOf = (server) => `http://127.0.0.1:${server.address().port}`;

async function setup() {
  const seen = [];
  const upstream = express();
  upstream.post("/api/v1/admin/login", express.json(), (req, res) => {
    if (req.body.password !== "right") return res.status(401).json({ message: "Invalid credentials." });
    res.json({ data: { token: "upstream-jwt", username: req.body.username } });
  });
  upstream.all("/api/v1/*", express.raw({ type: "*/*", limit: "10mb" }), (req, res) => {
    seen.push({ method: req.method, path: req.originalUrl, auth: req.get("authorization"), type: req.get("content-type"), size: req.body?.length ?? 0 });
    if (req.originalUrl.startsWith("/api/v1/admin/expired")) return res.status(401).json({ message: "expired" });
    res.json({ data: { ok: true } });
  });
  const upstreamServer = await listen(upstream);
  const app = createApp({
    appBackendUrl: urlOf(upstreamServer),
    frontendDist: "does-not-exist",
    cookieSecure: false,
    sessionTtlMs: 60_000,
    trustProxy: 0,
  });
  const server = await listen(app);
  const base = urlOf(server);
  const close = () => Promise.all([server, upstreamServer].map((s) => new Promise((r) => s.close(r))));
  return { base, seen, close };
}

async function signIn(base) {
  const res = await fetch(`${base}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: "admin", password: "right" }),
  });
  const body = await res.json();
  return { res, body, cookie: res.headers.get("set-cookie").split(";")[0] };
}

test("login keeps the admin token server-side", async () => {
  const { base, close } = await setup();
  try {
    const { res, body } = await signIn(base);
    assert.equal(res.status, 200);
    assert.equal(body.username, "admin");
    assert.ok(body.csrf);
    assert.ok(!JSON.stringify(body).includes("upstream-jwt"));
    const cookie = res.headers.get("set-cookie");
    assert.match(cookie, /HttpOnly/i);
    assert.match(cookie, /SameSite=Strict/i);

    const bad = await fetch(`${base}/api/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ username: "admin", password: "wrong" }),
    });
    assert.equal(bad.status, 401);
  } finally {
    await close();
  }
});

test("proxy adds the bearer token, enforces CSRF and the allowlist", async () => {
  const { base, seen, close } = await setup();
  try {
    const { body, cookie } = await signIn(base);

    const anon = await fetch(`${base}/api/app/admin/stats`);
    assert.equal(anon.status, 401);

    const ok = await fetch(`${base}/api/app/admin/stats?x=1`, { headers: { cookie } });
    assert.equal(ok.status, 200);
    assert.equal(seen.at(-1).auth, "Bearer upstream-jwt");
    assert.equal(seen.at(-1).path, "/api/v1/admin/stats?x=1");

    const noCsrf = await fetch(`${base}/api/app/festival-admin/announcements`, {
      method: "POST",
      headers: { cookie, "content-type": "application/json" },
      body: "{}",
    });
    assert.equal(noCsrf.status, 403);

    const withCsrf = await fetch(`${base}/api/app/festival-admin/announcements`, {
      method: "POST",
      headers: { cookie, "content-type": "application/json", "x-csrf-token": body.csrf },
      body: JSON.stringify({ title: "Hi" }),
    });
    assert.equal(withCsrf.status, 200);

    const blocked = await fetch(`${base}/api/app/users/profile`, { headers: { cookie } });
    assert.equal(blocked.status, 403);
  } finally {
    await close();
  }
});

test("multipart pass-template uploads stream through unchanged", async () => {
  const { base, seen, close } = await setup();
  try {
    const { body, cookie } = await signIn(base);
    const form = new FormData();
    form.append("artwork", new Blob([new Uint8Array(200_000)], { type: "image/png" }), "art.png");
    const res = await fetch(`${base}/api/app/festival-admin/passes/template`, {
      method: "POST",
      headers: { cookie, "x-csrf-token": body.csrf },
      body: form,
    });
    assert.equal(res.status, 200);
    const last = seen.at(-1);
    assert.equal(last.path, "/api/v1/festival-admin/passes/template");
    assert.match(last.type, /^multipart\/form-data; boundary=/);
    assert.ok(last.size > 200_000);
  } finally {
    await close();
  }
});

test("an expired upstream token ends the session", async () => {
  const { base, close } = await setup();
  try {
    const { cookie } = await signIn(base);
    const expired = await fetch(`${base}/api/app/admin/expired`, { headers: { cookie } });
    assert.equal(expired.status, 401);
    const after = await fetch(`${base}/api/auth/session`, { headers: { cookie } });
    assert.equal(after.status, 401);
  } finally {
    await close();
  }
});

test("allowlist covers admin areas and blocks everything else", () => {
  assert.ok(isAllowed("GET", "admin/stats"));
  assert.ok(isAllowed("PATCH", "festival-admin/events/0123456789abcdef01234567"));
  assert.ok(isAllowed("POST", "festival-admin/passes/template"));
  assert.ok(isAllowed("POST", "coordinator/notify/campus"));
  assert.ok(isAllowed("PUT", "app-config/features"));
  assert.ok(isAllowed("GET", "events"));
  assert.ok(!isAllowed("POST", "admin/login"));
  assert.ok(!isAllowed("POST", "coordinator/waitlist/auto-promote"));
  assert.ok(!isAllowed("DELETE", "users/me"));
  assert.ok(!isAllowed("POST", "events"));
  assert.ok(!isAllowed("GET", "admin/../users/profile"));
});
