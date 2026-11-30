import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

// ── Toasts ────────────────────────────────────────────────────────────────
const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const push = useCallback((kind, text) => {
    const id = Math.random().toString(36).slice(2);
    setToasts((list) => [...list, { id, kind, text }]);
    setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), kind === "error" ? 7000 : 4000);
  }, []);
  const value = useRef({
    success: (text) => push("success", text),
    error: (err) => push("error", typeof err === "string" ? err : err?.message || "Something went wrong"),
  }).current;
  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.kind}`}>{t.text}</div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);

// ── Data loading ──────────────────────────────────────────────────────────
export function useLoad(loader, deps = []) {
  const [state, setState] = useState({ data: null, loading: true, error: null });
  const counter = useRef(0);
  const reload = useCallback(async () => {
    const run = ++counter.current;
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const data = await loader();
      if (run === counter.current) setState({ data, loading: false, error: null });
    } catch (error) {
      if (run === counter.current) setState((s) => ({ ...s, loading: false, error }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => {
    reload();
  }, [reload]);
  return { ...state, reload };
}

// Runs an action with a busy flag and toasts the outcome.
export function useAction() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const run = useCallback(
    async (fn, successText) => {
      setBusy(true);
      try {
        const result = await fn();
        if (successText) toast.success(typeof successText === "function" ? successText(result) : successText);
        return result;
      } catch (err) {
        toast.error(err);
        return undefined;
      } finally {
        setBusy(false);
      }
    },
    [toast]
  );
  return [busy, run];
}

// ── Layout pieces ─────────────────────────────────────────────────────────
export function Page({ title, subtitle, actions, children }) {
  return (
    <section className="page">
      <header className="page-head">
        <div>
          <h1>{title}</h1>
          {subtitle && <p className="muted">{subtitle}</p>}
        </div>
        {actions && <div className="page-actions">{actions}</div>}
      </header>
      {children}
    </section>
  );
}

export function Card({ title, actions, children, className = "" }) {
  return (
    <div className={`card ${className}`}>
      {(title || actions) && (
        <div className="card-head">
          {title && <h2>{title}</h2>}
          {actions && <div className="row">{actions}</div>}
        </div>
      )}
      {children}
    </div>
  );
}

export function Loading({ state, children }) {
  if (state.error && !state.data) {
    return (
      <div className="notice notice-error">
        {state.error.message} <button className="btn btn-small" onClick={state.reload}>Retry</button>
      </div>
    );
  }
  if (state.loading && !state.data) return <div className="muted pad">Loading…</div>;
  return children;
}

export function Table({ columns, rows, empty = "Nothing here yet.", rowKey = (r) => r._id || r.id }) {
  if (!rows?.length) return <div className="muted pad">{empty}</div>;
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>{columns.map((c, i) => <th key={i} style={c.width ? { width: c.width } : undefined}>{c.label}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={rowKey(row) ?? i}>
              {columns.map((c, ci) => (
                <td key={ci}>{c.render ? c.render(row) : row[c.key] ?? "—"}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Pager({ page, totalPages, onChange }) {
  if (!totalPages || totalPages <= 1) return null;
  return (
    <div className="pager">
      <button className="btn btn-small" disabled={page <= 1} onClick={() => onChange(page - 1)}>Previous</button>
      <span className="muted">Page {page} of {totalPages}</span>
      <button className="btn btn-small" disabled={page >= totalPages} onClick={() => onChange(page + 1)}>Next</button>
    </div>
  );
}

export function Modal({ title, onClose, children, wide = false }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${wide ? "modal-wide" : ""}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="btn btn-ghost" onClick={onClose} aria-label="Close">✕</button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

export function Field({ label, hint, children, full = false }) {
  return (
    <label className={`field ${full ? "field-full" : ""}`}>
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  );
}

export function Badge({ value, tone }) {
  const tones = {
    approved: "good", verified: "good", confirmed: "good", booking_open: "good", used: "good", resolved: "good", active: "good",
    pending: "warn", waiting: "warn", shortlisted: "warn", verification_pending: "warn", upcoming: "warn", open: "warn", hold: "warn", promoted: "warn",
    rejected: "bad", revoked: "bad", cancelled: "bad", housefull: "bad", expired: "bad", booking_closed: "bad", inactive: "bad",
  };
  return <span className={`badge badge-${tone || tones[value] || "plain"}`}>{String(value ?? "—").replaceAll("_", " ")}</span>;
}

export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((t) => (
        <button key={t.value} role="tab" aria-selected={value === t.value} className={`tab ${value === t.value ? "tab-active" : ""}`} onClick={() => onChange(t.value)}>
          {t.label}{t.count !== undefined ? <span className="tab-count">{t.count}</span> : null}
        </button>
      ))}
    </div>
  );
}

// ── Formatting ────────────────────────────────────────────────────────────
export const fmtDate = (value) =>
  value ? new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "—";

// <input type="datetime-local"> works in local time without a zone suffix.
export const toLocalInput = (value) => {
  if (!value) return "";
  const d = new Date(value);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
export const fromLocalInput = (value) => (value ? new Date(value).toISOString() : undefined);

export const confirmAction = (text) => window.confirm(text);
