// Which app-backend endpoints the admin panel may reach, by method.
// Paths are relative to /api/v1. Anything not listed is refused by the
// gateway, so the panel can never be used to call student-only or internal
// routes (for example the secret-protected waitlist auto-promotion hook).
const RULES = [
  // Admin login is handled by the gateway itself.
  { methods: ["POST"], pattern: /^admin\/login$/, allow: false },
  // Stats, users, points, moderation, reports, tasks, submissions, PR reps.
  { methods: "*", pattern: /^admin\// },
  // Events, places, installations list, announcements, clubs, users,
  // bookings, waitlist, analytics, content audit, festival passes.
  { methods: "*", pattern: /^festival-admin\// },
  // Internal cron hook, guarded by a shared secret — not for people.
  { methods: "*", pattern: /^coordinator\/waitlist\/auto-promote$/, allow: false },
  // Event creation, status, capacity, live stats, push notifications.
  { methods: "*", pattern: /^coordinator\// },
  // Runtime settings: maintenance, feature switches, booking rules, points.
  { methods: ["GET"], pattern: /^app-config\/admin$/ },
  { methods: ["PATCH"], pattern: /^app-config$/ },
  { methods: ["PUT"], pattern: /^app-config\/[a-zA-Z]+$/ },
  { methods: ["POST"], pattern: /^app-config\/[a-zA-Z]+\/reset$/ },
  // Map installations.
  { methods: "*", pattern: /^installations(\/[a-f0-9]{24})?$/ },
  // Read-only lookups the forms need.
  { methods: ["GET"], pattern: /^events(\/[a-f0-9]{24})?$/ },
  { methods: ["GET"], pattern: /^clubs$/ },
  { methods: ["GET"], pattern: /^tasks\/genres$/ },
];

export function isAllowed(method, path) {
  const clean = path.replace(/^\/+/, "").split("?")[0];
  if (clean.includes("..")) return false;
  for (const rule of RULES) {
    const methodOk = rule.methods === "*" || rule.methods.includes(method);
    if (methodOk && rule.pattern.test(clean)) return rule.allow !== false;
  }
  return false;
}
