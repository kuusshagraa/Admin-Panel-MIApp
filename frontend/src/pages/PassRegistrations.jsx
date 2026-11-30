import { useState } from "react";
import { api } from "../api.js";
import { registrationsFromCsv } from "../csv.js";
import { Badge, Card, Field, Loading, Modal, Page, Pager, Table, Tabs, confirmAction, fmtDate, useAction, useLoad } from "../ui.jsx";

const STATUS_TABS = [
  { value: "", label: "All" },
  { value: "registered", label: "Registered" },
  { value: "shortlisted", label: "Shortlisted" },
  { value: "verification_pending", label: "Verification pending" },
  { value: "verified", label: "Verified" },
];

export default function PassRegistrations() {
  const [filters, setFilters] = useState({ status: "", day: "", college: "", search: "", page: 1 });
  const list = useLoad(() => api.get("festival-admin/passes/registrations", filters), [filters]);
  const sync = useLoad(() => api.get("festival-admin/passes/sync"));
  const [selected, setSelected] = useState(new Set());
  const [importing, setImporting] = useState(false);
  const [busy, run] = useAction();
  const data = list.data;
  const rows = data?.rows || [];
  const totalPages = data ? Math.ceil(data.total / data.pageSize) : 0;

  const update = (patch) => { setSelected(new Set()); setFilters({ ...filters, ...patch, page: patch.page ?? 1 }); };
  const toggle = (id) => setSelected((s) => { const next = new Set(s); next.has(id) ? next.delete(id) : next.add(id); return next; });
  const allOnPage = rows.length > 0 && rows.every((r) => selected.has(r._id));
  const toggleAll = () => setSelected(allOnPage ? new Set() : new Set(rows.map((r) => r._id)));
  const ids = [...selected].slice(0, 100);

  const shortlist = async () => {
    const r = await run(() => api.post("festival-admin/passes/shortlist", { ids }), (res) => `${res.data.updated} shortlisted`);
    if (r) { setSelected(new Set()); list.reload(); }
  };
  const invite = async () => {
    if (!confirmAction(`Email verification instructions to ${ids.length} shortlisted student(s)? Only shortlisted students who haven't been emailed are sent one.`)) return;
    const r = await run(() => api.post("festival-admin/passes/invitations", { ids }), (res) => `${res.data.queued} email(s) queued, ${res.data.skipped} skipped`);
    if (r) { setSelected(new Set()); list.reload(); sync.reload(); }
  };
  const runSync = async () => {
    await run(() => api.post("festival-admin/passes/sync"), (res) => res.message);
    sync.reload();
  };

  return (
    <Page
      title="Registrations & invites"
      subtitle="Festival registrations from the portal. Shortlist students, email them verification instructions, and passes appear in the app once verification syncs."
      actions={<button className="btn btn-primary" onClick={() => setImporting(true)}>Import CSV</button>}
    >
      <SyncCard sync={sync} onRun={runSync} busy={busy} />

      <Tabs
        value={filters.status}
        onChange={(status) => update({ status })}
        tabs={STATUS_TABS.map((t) => ({ ...t, count: t.value ? data?.counts?.[t.value] ?? 0 : undefined }))}
      />
      <div className="filters">
        <input placeholder="Search MI no., name, email, college" value={filters.search} onChange={(e) => update({ search: e.target.value })} />
        <select value={filters.day} onChange={(e) => update({ day: e.target.value })}>
          <option value="">All days</option>
          {data?.days?.map((d) => <option key={d}>{d}</option>)}
        </select>
        <select value={filters.college} onChange={(e) => update({ college: e.target.value })}>
          <option value="">All colleges</option>
          {data?.colleges?.map((c) => <option key={c}>{c}</option>)}
        </select>
        <span className="spacer" />
        <span className="muted">{selected.size} selected{selected.size > 100 ? " (max 100 per action)" : ""}</span>
        <button className="btn" disabled={busy || !selected.size} onClick={shortlist}>Shortlist</button>
        <button className="btn btn-primary" disabled={busy || !selected.size} onClick={invite}>Send verification email</button>
      </div>

      <Loading state={list}>
        <Table
          rows={rows}
          empty="No registrations. Import them from the festival portal's CSV."
          columns={[
            { label: <input type="checkbox" aria-label="Select page" checked={allOnPage} onChange={toggleAll} />, width: 36, render: (r) => <input type="checkbox" aria-label={`Select ${r.fullName}`} checked={selected.has(r._id)} onChange={() => toggle(r._id)} /> },
            { label: "Student", render: (r) => (<div><strong>{r.fullName}</strong><div className="muted small">{r.email}</div></div>) },
            { label: "MI no.", key: "miNo" },
            { label: "Day", key: "day" },
            { label: "College", key: "college" },
            { label: "Status", render: (r) => <Badge value={r.status} /> },
            { label: "Email", render: (r) => r.invitationError ? <span className="badge badge-bad" title={r.invitationError}>failed</span> : r.invitationSentAt ? `Sent ${fmtDate(r.invitationSentAt)}` : r.invitationQueuedAt ? "Queued" : "—" },
          ]}
        />
        <Pager page={filters.page} totalPages={totalPages} onChange={(page) => setFilters({ ...filters, page })} />
      </Loading>

      {importing && <ImportModal onClose={() => setImporting(false)} onDone={() => { setImporting(false); list.reload(); }} />}
    </Page>
  );
}

function SyncCard({ sync, onRun, busy }) {
  const s = sync.data;
  const last = s?.lastSync;
  return (
    <Card title="Verification sync" actions={<button className="btn btn-small" disabled={busy || !s?.configured} onClick={onRun}>Sync now</button>}>
      <Loading state={sync}>
        {s && (
          <div className="stack">
            <div className="row">
              <Badge value={s.configured ? "verification API connected" : "verification API not set"} tone={s.configured ? "good" : "bad"} />
              <Badge value={s.invitationsConfigured ? "invite emails ready" : "portal URL not set"} tone={s.invitationsConfigured ? "good" : "bad"} />
              <span className="muted small">Runs every {s.intervalMinutes} minutes.</span>
            </div>
            <div className="muted small">
              Last success: {fmtDate(last?.completedAt)}
              {last?.result && ` (${last.result.received} received, ${last.result.matched} matched)`}
              {last?.failedAt && <> · Last failure: {fmtDate(last.failedAt)} — {last.error}</>}
            </div>
            <div className="muted small">Email queue: {Object.entries(s.jobs || {}).map(([k, v]) => `${k} ${v}`).join(", ")}</div>
            {(!s.configured || !s.invitationsConfigured) && (
              <div className="notice">Set FESTIVAL_VERIFICATION_PORTAL_URL and FESTIVAL_VERIFICATION_API_URL on the app backend to send invites and sync verified students.</div>
            )}
          </div>
        )}
      </Loading>
    </Card>
  );
}

function ImportModal({ onClose, onDone }) {
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [progress, setProgress] = useState(null);
  const [busy, run] = useAction();

  const readFile = async (file) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) return setError("Use a CSV under 5 MB.");
    setText(await file.text());
  };

  const submit = async () => {
    setError("");
    let students;
    try {
      students = registrationsFromCsv(text);
    } catch (err) {
      return setError(err.message);
    }
    let added = 0;
    let existing = 0;
    const result = await run(async () => {
      for (let i = 0; i < students.length; i += 100) {
        setProgress(`Importing ${Math.min(i + 100, students.length)} of ${students.length}…`);
        const res = await api.post("festival-admin/passes/registrations/import", { students: students.slice(i, i + 100) });
        added += res.data.added;
        existing += res.data.existing;
      }
      return true;
    }, () => `${added} added, ${existing} already imported`);
    setProgress(null);
    if (result) onDone();
  };

  return (
    <Modal title="Import registrations" onClose={onClose} wide>
      <p className="muted">CSV with a header row. Required columns: <code>mi_no</code>, <code>full_name</code>, <code>email</code>, <code>day</code>. Optional: <code>college</code>. The MI number and day must match the app exactly. Re-importing a student and day changes nothing.</p>
      <input type="file" accept=".csv,text/csv" onChange={(e) => readFile(e.target.files?.[0])} />
      <Field label="Or paste CSV">
        <textarea rows={8} value={text} onChange={(e) => setText(e.target.value)} placeholder={"mi_no,full_name,email,day,college\nMI-12345,Asha Rao,asha@example.com,Day 1,IIT Bombay"} />
      </Field>
      {error && <div className="notice notice-error">{error}</div>}
      {progress && <div className="notice notice-info">{progress}</div>}
      <div className="form-actions">
        <button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn btn-primary" disabled={busy || !text.trim()} onClick={submit}>Import</button>
      </div>
    </Modal>
  );
}
