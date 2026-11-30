import { Link } from "react-router-dom";
import { api } from "../api.js";
import { Badge, Card, Loading, Page, Table, fmtDate, useLoad } from "../ui.jsx";

export default function Dashboard() {
  const stats = useLoad(() => api.get("admin/stats"));
  const live = useLoad(() => api.get("coordinator/dashboard"));
  const audit = useLoad(() => api.get("festival-admin/content-audit"));
  const analytics = useLoad(() => api.get("festival-admin/analytics/overview"));
  const reports = useLoad(() => api.get("admin/threads/reports", { status: "open" }));

  const s = stats.data;
  return (
    <Page
      title="Dashboard"
      subtitle="Live state of the Mood Indigo app."
      actions={<button className="btn" onClick={() => { stats.reload(); live.reload(); audit.reload(); analytics.reload(); reports.reload(); }}>Refresh</button>}
    >
      <Loading state={stats}>
        {s && (
          <div className="grid-stats">
            <div className="stat"><span className="muted">Users</span><strong>{s.totalUsers}</strong></div>
            <div className="stat"><span className="muted">New in 24 h</span><strong>{s.registrationsLast24h}</strong></div>
            <div className="stat"><span className="muted">New in 7 days</span><strong>{s.recentRegistrations}</strong></div>
            <div className="stat"><span className="muted">Posts awaiting approval</span><strong>{s.threads?.pending ?? 0}</strong></div>
            <div className="stat"><span className="muted">Open post reports</span><strong>{reports.data?.length ?? "…"}</strong></div>
            <div className="stat"><span className="muted">Content issues</span><strong>{audit.data?.issues?.length ?? "…"}</strong></div>
          </div>
        )}
      </Loading>

      {(s?.threads?.pending > 0 || reports.data?.length > 0) && (
        <div className="notice">
          Community needs attention: {s?.threads?.pending || 0} post(s) to approve and {reports.data?.length || 0} open report(s). Reports must be handled within 24 hours.{" "}
          <Link to="/moderation">Open moderation</Link>
        </div>
      )}
      {audit.data?.issues?.length > 0 && (
        <div className="notice">
          {audit.data.issues.length} placeholder or empty content item(s) would look unfinished to App Review. <Link to="/readiness">Review them</Link>
        </div>
      )}

      <Card title="Live events" actions={<button className="btn btn-small" onClick={live.reload}>Refresh</button>}>
        <Loading state={live}>
          <Table
            rowKey={(r) => r.eventId}
            rows={live.data}
            empty="No events yet."
            columns={[
              { label: "Event", key: "eventName" },
              { label: "Status", render: (r) => <Badge value={r.status} /> },
              { label: "Seats left", render: (r) => `${r.remaining} / ${r.capacity}` },
              { label: "Booked", key: "confirmedBookings" },
              { label: "Waitlist", key: "waitlistCount" },
              { label: "Inside now", key: "currentOccupancy" },
              { label: "Checked in", key: "checkedIn" },
              { label: "No-shows", key: "noShows" },
            ]}
          />
        </Loading>
      </Card>

      <Card title="Event analytics">
        <Loading state={analytics}>
          <Table
            rowKey={(r) => r.event._id}
            rows={analytics.data}
            columns={[
              { label: "Event", render: (r) => r.event.name },
              { label: "Starts", render: (r) => fmtDate(r.event.startTime) },
              { label: "Peak inside", render: (r) => r.analytics?.peakOccupancy ?? "—" },
              { label: "Entries", render: (r) => r.analytics?.totalEntries ?? "—" },
              { label: "Exits", render: (r) => r.analytics?.totalExits ?? "—" },
              { label: "No-shows", render: (r) => r.analytics?.noShows ?? "—" },
            ]}
          />
        </Loading>
      </Card>
    </Page>
  );
}
