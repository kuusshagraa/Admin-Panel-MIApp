// Every app-backend call goes through the panel's own backend at /api/app/…,
// which attaches the admin token server-side. The page only ever holds a
// CSRF token for write requests.

let csrfToken = null;

export class ApiError extends Error {
  constructor(message, status, data) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

const toQuery = (query) => {
  if (!query) return "";
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") params.set(key, String(value));
  }
  const text = params.toString();
  return text ? `?${text}` : "";
};

async function send(url, { method = "GET", body, form } = {}) {
  const headers = { accept: "application/json" };
  if (method !== "GET" && csrfToken) headers["x-csrf-token"] = csrfToken;
  let payload;
  if (form) payload = form;
  else if (body !== undefined) {
    headers["content-type"] = "application/json";
    payload = JSON.stringify(body);
  }
  let res;
  try {
    res = await fetch(url, { method, headers, body: payload, credentials: "same-origin" });
  } catch {
    throw new ApiError("Network error. Check your connection.", 0);
  }
  const type = res.headers.get("content-type") || "";
  const data = type.includes("application/json") ? await res.json().catch(() => null) : null;
  if (res.status === 401 && !url.startsWith("/api/auth/login")) {
    window.dispatchEvent(new Event("admin-session-ended"));
  }
  if (!res.ok) {
    throw new ApiError(data?.message || `Request failed (${res.status})`, res.status, data);
  }
  return data;
}

// App-backend responses are wrapped as { statuscode, data, message }.
export const api = {
  get: (path, query) => send(`/api/app/${path}${toQuery(query)}`).then((r) => r?.data),
  post: (path, body) => send(`/api/app/${path}`, { method: "POST", body: body ?? {} }),
  patch: (path, body) => send(`/api/app/${path}`, { method: "PATCH", body: body ?? {} }),
  put: (path, body) => send(`/api/app/${path}`, { method: "PUT", body: body ?? {} }),
  del: (path, query) => send(`/api/app/${path}${toQuery(query)}`, { method: "DELETE" }),
  upload: (path, form) => send(`/api/app/${path}`, { method: "POST", form }),
  async download(path, query, filename) {
    const res = await fetch(`/api/app/${path}${toQuery(query)}`, { credentials: "same-origin" });
    if (!res.ok) throw new ApiError(`Download failed (${res.status})`, res.status);
    const blob = await res.blob();
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  },
};

export const auth = {
  async session() {
    const data = await send("/api/auth/session");
    csrfToken = data.csrf;
    return data;
  },
  async login(username, password) {
    const data = await send("/api/auth/login", { method: "POST", body: { username, password } });
    csrfToken = data.csrf;
    return data;
  },
  async logout() {
    try {
      await send("/api/auth/logout", { method: "POST", body: {} });
    } finally {
      csrfToken = null;
    }
  },
};
