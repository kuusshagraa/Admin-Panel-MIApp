import { useState } from "react";
import { api } from "../api.js";
import { Badge, Card, Field, Loading, Modal, Page, Pager, Table, confirmAction, fmtDate, useAction, useLoad } from "../ui.jsx";

const ROLES = ["user", "moderator", "admin", "superadmin"];

export default function Users() {
  const [filters, setFilters] = useState({ q: "", college: "", pr_status: "", page: 1 });
  const list = useLoad(() => api.get("festival-admin/users", { ...filters, limit: 50 }), [filters]);
  const [openId, setOpenId] = useState(null);

  return (
    <Page title="Users" subtitle={list.data ? `${list.data.totalDocs} accounts` : "App accounts"}>
      <div className="filters">
        <input placeholder="Name, email or MI number" value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value, page: 1 })} />
        <input placeholder="College" value={filters.college} onChange={(e) => setFilters({ ...filters, college: e.target.value, page: 1 })} />
        <select value={filters.pr_status} onChange={(e) => setFilters({ ...filters, pr_status: e.target.value, page: 1 })}>
          <option value="">Any PR status</option>
          {["none", "pending", "approved", "rejected"].map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>
      <Loading state={list}>
        <Table
          rows={list.data?.users}
          empty="No users match."
          columns={[
            { label: "Name", render: (u) => (<div><strong>{u.full_name || "—"}</strong><div className="muted small">{u.email}</div></div>) },
            { label: "MI no.", key: "mi_no" },
            { label: "College", key: "college" },
            { label: "Points", key: "totalpoints" },
            { label: "Bookings", key: "bookingCount" },
            { label: "Role", render: (u) => <Badge value={u.role} tone={u.role === "user" ? "plain" : "warn"} /> },
            { label: "Joined", render: (u) => fmtDate(u.createdAt) },
            { label: "", render: (u) => <button className="btn btn-small" onClick={() => setOpenId(u._id)}>Open</button> },
          ]}
        />
        <Pager page={list.data?.page} totalPages={list.data?.totalPages} onChange={(page) => setFilters({ ...filters, page })} />
      </Loading>
      {openId && <UserDetail id={openId} onClose={() => setOpenId(null)} onChanged={list.reload} />}
    </Page>
  );
}

function UserDetail({ id, onClose, onChanged }) {
  const detail = useLoad(() => api.get(`festival-admin/users/${id}`), [id]);
  const [busy, run] = useAction();
  const [points, setPoints] = useState("");
  const u = detail.data?.user;

  const setRole = async (role) => {
    if (role !== "user" && !confirmAction(`Give ${u.full_name} the ${role} role?`)) return;
    await run(() => api.patch(`festival-admin/users/${id}/role`, { role }), "Role updated");
    detail.reload(); onChanged();
  };
  const savePoints = async () => {
    if (points === "") return;
    if (!confirmAction(`Set ${u.full_name}'s total to ${points} points? This is logged.`)) return;
    await run(() => api.patch(`admin/users/${id}/points`, { points: Number(points) }), "Points updated");
    setPoints(""); detail.reload(); onChanged();
  };
  const remove = async () => {
    if (!confirmAction(`Permanently delete ${u.full_name || u.email}'s account? Bookings are released and posts removed. This cannot be undone.`)) return;
    const ok = await run(() => api.del(`festival-admin/users/${id}`), "Account deleted");
    if (ok) { onChanged(); onClose(); }
  };

  return (
    <Modal title={u ? u.full_name || u.email : "User"} onClose={onClose} wide>
      <Loading state={detail}>
        {u && (
          <>
            <div className="grid-stats">
              <div className="stat"><span className="muted">Email</span><div>{u.email}</div></div>
              <div className="stat"><span className="muted">MI number</span><div>{u.mi_no || "—"}</div></div>
              <div className="stat"><span className="muted">Points</span><strong>{u.totalpoints ?? 0}</strong></div>
              <div className="stat"><span className="muted">PR status</span><div><Badge value={u.pr_status || "none"} /></div></div>
              <div className="stat"><span className="muted">College</span><div>{u.college || "—"}</div></div>
              <div className="stat"><span className="muted">Joined</span><div>{fmtDate(u.createdAt)}</div></div>
            </div>
            <div className="grid-2">
              <Card title="Role">
                <Field label="Access level" hint="Moderators and admins can use staff tools in the app (QR scanning).">
                  <select value={u.role} disabled={busy} onChange={(e) => setRole(e.target.value)}>
                    {ROLES.map((r) => <option key={r}>{r}</option>)}
                  </select>
                </Field>
              </Card>
              <Card title="Points">
                <div className="row">
                  <input type="number" min="0" placeholder={`Current: ${u.totalpoints ?? 0}`} value={points} onChange={(e) => setPoints(e.target.value)} style={{ width: 160 }} />
                  <button className="btn" disabled={busy || points === ""} onClick={savePoints}>Set total</button>
                </div>
              </Card>
            </div>
            <Card title={`Bookings (${detail.data.bookings?.length || 0})`}>
              <Table rows={detail.data.bookings} empty="No bookings." columns={[
                { label: "Event", render: (b) => b.eventId?.name || "—" },
                { label: "Status", render: (b) => <Badge value={b.status} /> },
                { label: "Booked", render: (b) => fmtDate(b.createdAt) },
              ]} />
            </Card>
            <Card title="Points history">
              <Table rows={detail.data.pointsLog} empty="No points yet." columns={[
                { label: "Change", render: (p) => (p.points > 0 ? `+${p.points}` : p.points) },
                { label: "Reason", key: "reason" },
                { label: "When", render: (p) => fmtDate(p.createdAt) },
              ]} />
            </Card>
            <Card title="Community posts">
              <Table rows={detail.data.threads} empty="No posts." columns={[
                { label: "Title", key: "title" },
                { label: "Status", render: (t) => <Badge value={t.status} /> },
                { label: "Posted", render: (t) => fmtDate(t.createdAt) },
              ]} />
            </Card>
            <div className="row"><span className="spacer" /><button className="btn btn-danger" disabled={busy} onClick={remove}>Delete account</button></div>
          </>
        )}
      </Loading>
    </Modal>
  );
}
