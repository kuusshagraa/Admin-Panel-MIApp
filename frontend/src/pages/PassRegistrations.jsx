import { useState } from "react";
import { api } from "../api.js";
import { registrationsFromCsv } from "../csv.js";
import { PASS_TYPES } from "../passTypes.js";
import { Badge, Card, Field, Loading, Modal, Page, Pager, Table, Tabs, confirmAction, fmtDate, useAction, useLoad } from "../ui.jsx";

// Day visitors are shortlisted by hand; accommodation bookers arrive already
// confirmed (they booked a stay), so their list starts at "not emailed yet".
const STATUS_TABS = {
  day: [
    { value: "", label: "All" },
    { value: "registered", label: "Registered" },
    { value: "shortlisted", label: "Shortlisted" },
    { value: "verification_pending", label: "Emailed" },
    { value: "verified", label: "Verified" },
  ],
  accommodation: [
    { value: "", label: "All" },
    { value: "shortlisted", label: "Not emailed yet" },
    { value: "verification_pending", label: "Emailed" },
    { value: "verified", label: "Verified" },
  ],
};

export default function PassRegistrations({ passType = "day" }) {
  const kind = PASS_TYPES[passType];
  const isStay = passType === "accommodation";
  const [filters, setFilters] = useState({ status: "", day: "", college: "", hostel: "", search: "", page: 1 });
  const list = useLoad(() => api.get("festival-admin/passes/registrations", { ...filters, passType }), [filters, passType]);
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
  const after = () => { setSelected(new Set()); list.reload(); sync.reload(); };

  const shortlist = async () => {
    const r = await run(() => api.post("festival-admin/passes/shortlist", { ids }), (res) => `${res.data.updated} shortlisted`);
    if (r) after();
  };
  const emailSelected = async () => {
    if (!confirmAction(`Email verification instructions to ${ids.length} selected ${isStay ? "accommodation booker(s)" : "student(s)"}? Anyone already emailed is skipped.`)) return;
    const r = await run(() => api.post("festival-admin/passes/invitations", { ids }), (res) => `${res.data.queued} email(s) queued, ${res.data.skipped} skipped`);
    if (r) after();
  };
  const emailAll = async () => {
    const count = data?.pendingInvites || 0;
    if (!confirmAction(`Email all ${count} ${isStay ? "accommodation booker(s)" : "shortlisted student(s)"} who haven't been emailed yet?`)) return;
    const r = await run(() => api.post("festival-admin/passes/invitations", { all: true, passType }), (res) => `${res.data.queued} email(s) queued`);
    if (r) after();
  };
  const runSync = async () => {
    await run(() => api.post("festival-admin/passes/sync"), (res) => res.message);
    sync.reload();
  };

  const columns = [
    { label: <input type="checkbox" aria-label="Select page" checked={allOnPage} onChange={toggleAll} />, width: 36, render: (r) => <input type="checkbox" aria-label={`Select ${r.fullName}`} checked={selected.has(r._id)} onChange={() => toggle(r._id)} /> },
    { label: isStay ? "Guest" : "Student", render: (r) => (<div><strong>{r.fullName}</strong><div className="muted small">{r.email}</div></div>) },
    { label: "MI no.", key: "miNo" },
    ...(isStay
      ? [{ label: "Booking ID", render: (r) => r.bookingRef || "—" }, { label: "Hostel", render: (r) => r.hostel || "—" }]
      : [{ label: "Day", key: "day" }]),
    { label: "College", key: "college" },
    { label: "Status", render: (r) => <Badge value={r.status} /> },
    { label: "Email", render: (r) => r.invitationError ? <span className="badge badge-bad" title={r.invitationError}>failed</span> : r.invitationSentAt ? `Sent ${fmtDate(r.invitationSentAt)}` : r.invitationQueuedAt ? "Queued" : "—" },
  ];

  return (
    <Page
      title={isStay ? "Accommodation passes: bookings & emails" : "Day passes: registrations & invites"}
      subtitle={isStay
        ? "Import the accommodation bookings CSV. Everyone on it is emailed verification instructions, and once verified they get one pass valid for every festival day."
        : "Festival registrations from the portal. Shortlist students, email them verification instructions, and day passes appear in the app once verification syncs."}
      actions={<button className="btn btn-primary" onClick={() => setImporting(true)}>Import CSV</button>}
    >
      <SyncCard sync={sync} onRun={runSync} busy={busy} />

      {data?.pendingInvites > 0 && (
        <div className="notice notice-info row">
          <span>{data.pendingInvites} {isStay ? "accommodation booker(s) haven't" : "shortlisted student(s) haven't"} been emailed yet.</span>
          <span className="spacer" />
          <button className="btn btn-primary btn-small" disabled={busy} onClick={emailAll}>Email all {data.pendingInvites}</button>
        </div>
      )}

      <Tabs
        value={filters.status}
        onChange={(status) => update({ status })}
        tabs={STATUS_TABS[passType].map((t) => ({ ...t, count: t.value ? data?.counts?.[t.value] ?? 0 : undefined }))}
      />
      <div className="filters">
        <input placeholder={isStay ? "Search MI no., name, email, booking ID" : "Search MI no., name, email, college"} value={filters.search} onChange={(e) => update({ search: e.target.value })} />
        {isStay ? (
          <select value={filters.hostel} onChange={(e) => update({ hostel: e.target.value })}>
            <option value="">All hostels</option>
            {data?.hostels?.map((h) => <option key={h}>{h}</option>)}
          </select>
        ) : (
          <select value={filters.day} onChange={(e) => update({ day: e.target.value })}>
            <option value="">All days</option>
            {data?.days?.map((d) => <option key={d}>{d}</option>)}
          </select>
        )}
        <select value={filters.college} onChange={(e) => update({ college: e.target.value })}>
          <option value="">All colleges</option>
          {data?.colleges?.map((c) => <option key={c}>{c}</option>)}
        </select>
        <span className="spacer" />
        <span className="muted">{selected.size} selected{selected.size > 100 ? " (max 100 per action)" : ""}</span>
        {!isStay && <button className="btn" disabled={busy || !selected.size} onClick={shortlist}>Shortlist</button>}
        <button className="btn" disabled={busy || !selected.size} onClick={emailSelected}>Email selected</button>
      </div>

      <Loading state={list}>
        <Table rows={rows} columns={columns} empty={isStay ? "No accommodation bookings yet. Import the bookings CSV." : "No registrations. Import them from the festival portal's CSV."} />
        <Pager page={filters.page} totalPages={totalPages} onChange={(page) => setFilters({ ...filters, page })} />
      </Loading>

      {importing && <ImportModal kind={kind} onClose={() => setImporting(false)} onDone={() => { setImporting(false); list.reload(); }} />}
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
              <span className="muted small">Runs every {s.intervalMinutes} minutes for both pass types.</span>
            </div>
            <div className="muted small">
              Last success: {fmtDate(last?.completedAt)}
              {last?.result && ` (${last.result.received} received, ${last.result.matched} matched)`}
              {last?.failedAt && <> · Last failure: {fmtDate(last.failedAt)} — {last.error}</>}
            </div>
            <div className="muted small">Email queue: {Object.entries(s.jobs || {}).map(([k, v]) => `${k} ${v}`).join(", ")}</div>
            {(!s.configured || !s.invitationsConfigured) && (
              <div className="notice">Set FESTIVAL_VERIFICATION_PORTAL_URL and FESTIVAL_VERIFICATION_API_URL on the app backend to send emails and sync verified attendees.</div>
            )}
          </div>
        )}
      </Loading>
    </Card>
  );
}

function ImportModal({ kind, onClose, onDone }) {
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
    let people;
    try {
      people = registrationsFromCsv(text, kind.key);
    } catch (err) {
      return setError(err.message);
    }
    let added = 0;
    let existing = 0;
    const result = await run(async () => {
      for (let i = 0; i < people.length; i += 100) {
        setProgress(`Importing ${Math.min(i + 100, people.length)} of ${people.length}…`);
        const res = await api.post("festival-admin/passes/registrations/import", { passType: kind.key, students: people.slice(i, i + 100) });
        added += res.data.added;
        existing += res.data.existing;
      }
      return true;
    }, () => `${added} added, ${existing} already imported`);
    setProgress(null);
    if (result) onDone();
  };

  return (
    <Modal title={`Import ${kind.name.toLowerCase()}`} onClose={onClose} wide>
      <p className="muted">CSV with a header row. {kind.importHint} Re-importing someone changes nothing.</p>
      {kind.key === "accommodation" && <p className="muted small">After importing, use <strong>Email all</strong> to send everyone their verification instructions.</p>}
      <input type="file" accept=".csv,text/csv" onChange={(e) => readFile(e.target.files?.[0])} />
      <Field label="Or paste CSV">
        <textarea rows={8} value={text} onChange={(e) => setText(e.target.value)} placeholder={kind.example} />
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
