import { useState } from "react";
import { api } from "../api.js";
import { Badge, Loading, Page, Pager, Table, Tabs, fmtDate, useAction, useLoad } from "../ui.jsx";

const REASONS = { spam: "Spam or scam", harassment: "Harassment", hate: "Hate speech", sexual: "Sexual content", violence: "Violence or threats", other: "Other" };

export default function Moderation() {
  const [tab, setTab] = useState("pending");
  const counts = useLoad(async () => {
    const [pending, reports] = await Promise.all([
      api.get("admin/threads/pending", { limit: 1 }),
      api.get("admin/threads/reports", { status: "open" }),
    ]);
    return { pending: pending?.totalDocs ?? 0, reports: reports?.length ?? 0 };
  });

  return (
    <Page title="Moderation & reports" subtitle="Posts appear in the app only after approval. Handle reports within 24 hours — the app promises this to users and App Review checks it.">
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: "pending", label: "Awaiting approval", count: counts.data?.pending },
          { value: "reports", label: "Open reports", count: counts.data?.reports },
          { value: "resolved", label: "Resolved reports" },
          { value: "all", label: "All posts" },
        ]}
      />
      {tab === "pending" && <Posts source="admin/threads/pending" onChanged={counts.reload} />}
      {tab === "all" && <Posts source="admin/threads" withStatusFilter onChanged={counts.reload} />}
      {tab === "reports" && <Reports status="open" onChanged={counts.reload} />}
      {tab === "resolved" && <Reports status="resolved" onChanged={counts.reload} />}
    </Page>
  );
}

function Posts({ source, withStatusFilter = false, onChanged }) {
  const [filters, setFilters] = useState({ page: 1, status: "" });
  const list = useLoad(() => api.get(source, { page: filters.page, limit: 20, status: filters.status }), [source, filters]);
  const [busy, run] = useAction();
  const setStatus = async (thread, status) => {
    await run(() => api.patch(`admin/threads/${thread._id}/status`, { status }), status === "approved" ? "Post approved" : status === "rejected" ? "Post removed" : "Post moved back to review");
    list.reload();
    onChanged();
  };
  return (
    <>
      {withStatusFilter && (
        <div className="filters">
          <select value={filters.status} onChange={(e) => setFilters({ page: 1, status: e.target.value })}>
            <option value="">All statuses</option>
            {["pending", "approved", "rejected"].map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>
      )}
      <Loading state={list}>
        <Table
          rows={list.data?.threads}
          empty="Nothing to review."
          columns={[
            { label: "Post", render: (t) => (<div><strong>{t.title}</strong><div className="clamp">{t.content}</div>{t.image?.url && <a href={t.image.url} target="_blank" rel="noreferrer">Image</a>}</div>) },
            { label: "Author", render: (t) => (<div>{t.created_by?.full_name || "Deleted account"}<div className="muted small">{t.created_by?.email}</div></div>) },
            { label: "Club", render: (t) => t.club?.name },
            { label: "Status", render: (t) => <Badge value={t.status} /> },
            { label: "Posted", render: (t) => fmtDate(t.createdAt) },
            { label: "", render: (t) => (
              <div className="row">
                {t.status !== "approved" && <button className="btn btn-small btn-primary" disabled={busy} onClick={() => setStatus(t, "approved")}>Approve</button>}
                {t.status !== "rejected" && <button className="btn btn-small btn-danger" disabled={busy} onClick={() => setStatus(t, "rejected")}>Reject</button>}
              </div>
            ) },
          ]}
        />
        <Pager page={list.data?.page} totalPages={list.data?.totalPages} onChange={(page) => setFilters({ ...filters, page })} />
      </Loading>
    </>
  );
}

function Reports({ status, onChanged }) {
  const list = useLoad(() => api.get("admin/threads/reports", { status }), [status]);
  const [busy, run] = useAction();
  const after = () => { list.reload(); onChanged(); };
  const removePost = async (r) => {
    await run(() => api.patch(`admin/threads/${r.thread._id}/status`, { status: "rejected" }), "Post removed and its reports resolved");
    after();
  };
  const keepPost = async (r) => {
    await run(() => api.patch(`admin/threads/reports/${r._id}/resolve`), "Report closed; post kept");
    after();
  };
  return (
    <Loading state={list}>
      <Table
        rows={list.data}
        empty={status === "open" ? "No open reports." : "No resolved reports yet."}
        columns={[
          { label: "Reported post", render: (r) => r.thread ? (<div><strong>{r.thread.title}</strong><div className="clamp">{r.thread.content}</div><Badge value={r.thread.status} /></div>) : <span className="muted">Post deleted</span> },
          { label: "Reason", render: (r) => (<div>{REASONS[r.reason] || r.reason}{r.details && <div className="muted small">{r.details}</div>}</div>) },
          { label: "Author", render: (r) => r.author?.full_name || "—" },
          { label: "Reported by", render: (r) => r.reporter?.full_name || "Deleted account" },
          { label: "When", render: (r) => fmtDate(r.createdAt) },
          ...(status === "open" ? [{ label: "", render: (r) => (
            <div className="row">
              {r.thread && <button className="btn btn-small btn-danger" disabled={busy} onClick={() => removePost(r)}>Remove post</button>}
              <button className="btn btn-small" disabled={busy} onClick={() => keepPost(r)}>Keep post</button>
            </div>
          ) }] : []),
        ]}
      />
    </Loading>
  );
}
