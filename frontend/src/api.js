// Every call goes to the app backend's admin panel API: /admin-panel/api/app/<path>
// reaches /api/v1/<path> with the admin token attached server-side, and
// /admin-panel/api/auth/* signs in and out. The page only ever holds a CSRF token
// for write requests.
//
// Served by the app backend itself (at /admin-panel) the API is same-origin. When
// the site is hosted elsewhere on the same site (e.g. another *.moodi.org
// host), build with VITE_ADMIN_API_URL=https://appbackend26.moodi.org/admin-panel/api.
const API = (import.meta.env.VITE_ADMIN_API_URL || `${import.meta.env.BASE_URL}api`).replace(/\/+$/, "");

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
    res = await fetch(url, { method, headers, body: payload, credentials: "include" });
  } catch {
    throw new ApiError("Network error. Check your connection.", 0);
  }
  const type = res.headers.get("content-type") || "";
  const data = type.includes("application/json") ? await res.json().catch(() => null) : null;
  if (res.status === 401 && !url.startsWith(`${API}/auth/login`)) {
    window.dispatchEvent(new Event("admin-session-ended"));
  }
  if (!res.ok) {
    throw new ApiError(data?.message || `Request failed (${res.status})`, res.status, data);
  }
  return data;
}

// App-backend responses are wrapped as { statuscode, data, message }.
export const api = {
  get: (path, query) => send(`${API}/app/${path}${toQuery(query)}`).then((r) => r?.data),
  post: (path, body) => send(`${API}/app/${path}`, { method: "POST", body: body ?? {} }),
  patch: (path, body) => send(`${API}/app/${path}`, { method: "PATCH", body: body ?? {} }),
  put: (path, body) => send(`${API}/app/${path}`, { method: "PUT", body: body ?? {} }),
  del: (path, query) => send(`${API}/app/${path}${toQuery(query)}`, { method: "DELETE" }),
  upload: (path, form) => send(`${API}/app/${path}`, { method: "POST", form }),
  async download(path, query, filename) {
    const res = await fetch(`${API}/app/${path}${toQuery(query)}`, { credentials: "include" });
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
    const data = await send(`${API}/auth/session`);
    csrfToken = data.csrf;
    return data;
  },
  async login(username, password) {
    const data = await send(`${API}/auth/login`, { method: "POST", body: { username, password } });
    csrfToken = data.csrf;
    return data;
  },
  async logout() {
    try {
      await send(`${API}/auth/logout`, { method: "POST", body: {} });
    } finally {
      csrfToken = null;
    }
  },
};
