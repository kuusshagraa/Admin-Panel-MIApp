import { useState } from "react";
import { api } from "../api.js";
import { useEventOptions } from "../hooks.js";
import { Badge, Loading, Page, Pager, Table, confirmAction, fmtDate, useAction, useLoad } from "../ui.jsx";

export default function Bookings() {
  const events = useEventOptions();
  const [filters, setFilters] = useState({ eventId: "", status: "", q: "", page: 1 });
  const list = useLoad(() => api.get("festival-admin/bookings", { ...filters, limit: 50 }), [filters]);
  const [busy, run] = useAction();

  const cancel = async (b) => {
    if (!confirmAction(`Cancel ${b.userId?.full_name || "this"}'s ticket for ${b.eventId?.name}? The seat goes to the waitlist first.`)) return;
    await run(() => api.post(`festival-admin/bookings/${b._id}/cancel`), "Booking cancelled");
    list.reload();
  };
  const checkIn = async (b) => {
    await run(() => api.post(`festival-admin/bookings/${b._id}/check-in`), "Checked in");
    list.reload();
  };
  const exportCsv = () =>
    run(() => api.download("festival-admin/bookings/export", { eventId: filters.eventId }, `bookings${filters.eventId ? "-" + filters.eventId : ""}.csv`), "Export downloaded");

  return (
    <Page
      title="Bookings & tickets"
      subtitle="Event tickets students booked in the app. Look one up by its QR code."
      actions={<button className="btn" disabled={busy} onClick={exportCsv}>Export CSV</button>}
    >
      <div className="filters">
        <select value={filters.eventId} onChange={(e) => setFilters({ ...filters, eventId: e.target.value, page: 1 })}>
          <option value="">All events</option>
          {events.data?.map((e) => <option key={e._id} value={e._id}>{e.name}</option>)}
        </select>
        <select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value, page: 1 })}>
          <option value="">All statuses</option>
          {["confirmed", "used", "cancelled", "hold"].map((s) => <option key={s}>{s}</option>)}
        </select>
        <input placeholder="QR code" value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value, page: 1 })} />
      </div>
      <Loading state={list}>
        <Table
          rows={list.data?.bookings}
          empty="No bookings match."
          columns={[
            { label: "Student", render: (b) => (<div>{b.userId?.full_name || "Deleted account"}<div className="muted small">{b.userId?.email} · {b.userId?.mi_no}</div></div>) },
            { label: "Event", render: (b) => (<div>{b.eventId?.name}<div className="muted small">{fmtDate(b.eventId?.startTime)}</div></div>) },
            { label: "Status", render: (b) => <Badge value={b.status} /> },
            { label: "QR", render: (b) => <code>{b.qrCode}</code> },
            { label: "Checked in", render: (b) => fmtDate(b.checkedInAt) },
            { label: "Booked", render: (b) => fmtDate(b.createdAt) },
            { label: "", render: (b) => (
              <div className="row">
                {b.status === "confirmed" && !b.checkedInAt && <button className="btn btn-small" disabled={busy} onClick={() => checkIn(b)}>Check in</button>}
                {b.status === "confirmed" && <button className="btn btn-small btn-danger" disabled={busy} onClick={() => cancel(b)}>Cancel</button>}
              </div>
            ) },
          ]}
        />
        <Pager page={list.data?.page} totalPages={list.data?.totalPages} onChange={(page) => setFilters({ ...filters, page })} />
      </Loading>
    </Page>
  );
}
