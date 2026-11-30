import { useState } from "react";
import { api } from "../api.js";
import { useEventOptions } from "../hooks.js";
import { Badge, Loading, Page, Pager, Table, confirmAction, fmtDate, useAction, useLoad } from "../ui.jsx";

export default function Waitlist() {
  const events = useEventOptions();
  const [filters, setFilters] = useState({ eventId: "", status: "waiting", page: 1 });
  const list = useLoad(() => api.get("festival-admin/waitlist", { ...filters, limit: 50 }), [filters]);
  const [count, setCount] = useState(1);
  const [busy, run] = useAction();

  const remove = async (entry) => {
    if (!confirmAction(`Remove ${entry.userId?.full_name || "this student"} from the waitlist?`)) return;
    await run(() => api.del(`festival-admin/waitlist/${entry._id}`), "Removed from waitlist");
    list.reload();
  };
  const promote = async () => {
    await run(() => api.post("coordinator/waitlist/promote", { eventId: filters.eventId, count: Number(count) }), (r) => r?.message || "Promoted");
    list.reload();
  };

  return (
    <Page title="Waitlist" subtitle="Students queued for full events.">
      <div className="filters">
        <select value={filters.eventId} onChange={(e) => setFilters({ ...filters, eventId: e.target.value, page: 1 })}>
          <option value="">All events</option>
          {events.data?.map((e) => <option key={e._id} value={e._id}>{e.name}</option>)}
        </select>
        <select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value, page: 1 })}>
          <option value="">All statuses</option>
          {["waiting", "promoted", "expired", "cancelled"].map((s) => <option key={s}>{s}</option>)}
        </select>
        {filters.eventId && (
          <div className="row">
            <input type="number" min="1" max="100" value={count} onChange={(e) => setCount(e.target.value)} style={{ width: 80 }} />
            <button className="btn btn-primary" disabled={busy} onClick={promote}>Promote next {count}</button>
          </div>
        )}
      </div>
      <Loading state={list}>
        <Table
          rows={list.data?.entries}
          empty="Nobody is waiting."
          columns={[
            { label: "#", key: "position" },
            { label: "Student", render: (w) => (<div>{w.userId?.full_name || "Deleted account"}<div className="muted small">{w.userId?.email}</div></div>) },
            { label: "Event", render: (w) => w.eventId?.name },
            { label: "Status", render: (w) => <Badge value={w.status} /> },
            { label: "Joined", render: (w) => fmtDate(w.createdAt) },
            { label: "", render: (w) => <button className="btn btn-small btn-danger" disabled={busy} onClick={() => remove(w)}>Remove</button> },
          ]}
        />
        <Pager page={list.data?.page} totalPages={list.data?.totalPages} onChange={(page) => setFilters({ ...filters, page })} />
      </Loading>
    </Page>
  );
}
