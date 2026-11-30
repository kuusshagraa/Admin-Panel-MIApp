import { useState } from "react";
import { api } from "../api.js";
import { Badge, Loading, Page, Pager, Table, fmtDate, useAction, useLoad } from "../ui.jsx";

export default function PrReps() {
  const [filters, setFilters] = useState({ status: "pending", page: 1 });
  const list = useLoad(() => api.get("admin/pr-candidates", { ...filters, limit: 20 }), [filters]);
  const [busy, run] = useAction();
  const setStatus = async (u, status) => {
    await run(() => api.patch(`admin/pr-candidates/${u._id}/status`, { status }), status === "approved" ? `${u.full_name} is now a PR representative` : "Status updated");
    list.reload();
  };
  return (
    <Page title="PR representatives" subtitle={`Students who crossed the points threshold${list.data?.threshold ? ` (${list.data.threshold} points, change it in App settings)` : ""}. Approving emails them and shows a congratulations message in the app.`}>
      <div className="filters">
        <select value={filters.status} onChange={(e) => setFilters({ status: e.target.value, page: 1 })}>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="">Everyone in the queue</option>
        </select>
      </div>
      <Loading state={list}>
        <Table
          rows={list.data?.candidates}
          empty="Nobody in this list."
          columns={[
            { label: "Student", render: (u) => (<div>{u.full_name}<div className="muted small">{u.email} · {u.mi_no}</div></div>) },
            { label: "College", key: "college" },
            { label: "Points", key: "totalpoints" },
            { label: "Status", render: (u) => <Badge value={u.pr_status} /> },
            { label: "Qualified", render: (u) => fmtDate(u.pr_qualified_at) },
            { label: "", render: (u) => (
              <div className="row">
                {u.pr_status !== "approved" && <button className="btn btn-small btn-primary" disabled={busy} onClick={() => setStatus(u, "approved")}>Approve</button>}
                {u.pr_status !== "rejected" && <button className="btn btn-small btn-danger" disabled={busy} onClick={() => setStatus(u, "rejected")}>Reject</button>}
              </div>
            ) },
          ]}
        />
        <Pager page={list.data?.page} totalPages={list.data?.totalPages} onChange={(page) => setFilters({ ...filters, page })} />
      </Loading>
    </Page>
  );
}
