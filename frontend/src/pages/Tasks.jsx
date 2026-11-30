import { useState } from "react";
import { api } from "../api.js";
import { Badge, Field, Loading, Modal, Page, Pager, Table, Tabs, confirmAction, fmtDate, useAction, useLoad } from "../ui.jsx";

export default function Tasks() {
  const [tab, setTab] = useState("tasks");
  return (
    <Page title="Tasks & submissions" subtitle="Tasks students complete for points, and the proof they submit.">
      <Tabs value={tab} onChange={setTab} tabs={[{ value: "tasks", label: "Tasks" }, { value: "submissions", label: "Submissions to review" }]} />
      {tab === "tasks" ? <TaskList /> : <Submissions />}
    </Page>
  );
}

function TaskList() {
  const list = useLoad(() => api.get("admin/tasks"));
  const genres = useLoad(() => api.get("admin/tasks/genres"));
  const [editing, setEditing] = useState(null);
  const [busy, run] = useAction();
  const genreName = (id) => genres.data?.find((g) => g._id === (id?._id || id))?.name || id?.name || "—";
  const remove = async (t) => {
    if (!confirmAction(`Delete "${t.title}"?`)) return;
    await run(() => api.del(`admin/tasks/${t._id}`), "Task deleted");
    list.reload();
  };
  return (
    <>
      <div className="row"><span className="spacer" /><button className="btn btn-primary" onClick={() => setEditing({})}>New task</button></div>
      <Loading state={list}>
        <Table
          rows={list.data}
          columns={[
            { label: "Task", render: (t) => (<div><strong>{t.title}</strong><div className="muted small clamp">{t.description}</div></div>) },
            { label: "Genre", render: (t) => genreName(t.club) },
            { label: "Points", render: (t) => `${t.points}${t.points_diff_college ? ` / ${t.points_diff_college}` : ""}` },
            { label: "Proof", render: (t) => (t.requiresLink ? `${t.linkType} link` : "None") },
            { label: "Flags", render: (t) => (<div className="row">{t.pinned && <Badge value="featured" tone="good" />}{t.type === "referral" && <Badge value="referral" tone="plain" />}</div>) },
            { label: "", render: (t) => (
              <div className="row">
                <button className="btn btn-small" onClick={() => setEditing({ task: t })}>Edit</button>
                <button className="btn btn-small btn-danger" disabled={busy} onClick={() => remove(t)}>Delete</button>
              </div>
            ) },
          ]}
        />
      </Loading>
      {editing && <TaskForm task={editing.task} genres={genres.data || []} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); list.reload(); }} />}
    </>
  );
}

function TaskForm({ task, genres, onClose, onSaved }) {
  const [f, setF] = useState({
    title: task?.title || "", description: task?.description || "",
    points: String(task?.points ?? 10), points_diff_college: String(task?.points_diff_college ?? 0),
    club: task?.club?._id || task?.club || "", pinned: Boolean(task?.pinned), type: task?.type || "standard",
    requiresLink: Boolean(task?.requiresLink), linkType: task?.linkType || "drive",
  });
  const [busy, run] = useAction();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  const save = async (e) => {
    e.preventDefault();
    const body = { ...f, points: Number(f.points), points_diff_college: Number(f.points_diff_college), club: f.club || null };
    const ok = await run(() => (task ? api.patch(`admin/tasks/${task._id}`, body) : api.post("admin/tasks", body)), "Task saved");
    if (ok) onSaved();
  };
  return (
    <Modal title={task ? "Edit task" : "New task"} onClose={onClose} wide>
      <form className="form-grid" onSubmit={save}>
        <Field label="Title" full><input value={f.title} onChange={set("title")} required /></Field>
        <Field label="Description" full hint="The app only accepts links as proof, so ask for a link, not an upload."><textarea value={f.description} onChange={set("description")} /></Field>
        <Field label="Genre">
          <select value={f.club} onChange={set("club")}>
            <option value="">None</option>
            {genres.map((g) => <option key={g._id} value={g._id}>{g.name}</option>)}
          </select>
        </Field>
        <Field label="Type"><select value={f.type} onChange={set("type")}><option value="standard">Standard</option><option value="referral">Referral</option></select></Field>
        <Field label="Points"><input type="number" min="0" value={f.points} onChange={set("points")} /></Field>
        <Field label="Points (different college)" hint="Referral tasks only"><input type="number" min="0" value={f.points_diff_college} onChange={set("points_diff_college")} /></Field>
        <label className="check"><input type="checkbox" checked={f.requiresLink} onChange={set("requiresLink")} /> Requires a proof link</label>
        <Field label="Link type">
          <select value={f.linkType} onChange={set("linkType")} disabled={!f.requiresLink}>
            {["drive", "linkedin", "whatsapp", "instagram"].map((l) => <option key={l}>{l}</option>)}
          </select>
        </Field>
        <label className="check field-full"><input type="checkbox" checked={f.pinned} onChange={set("pinned")} /> Featured at the top of the Tasks screen</label>
        <div className="form-actions">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy}>Save</button>
        </div>
      </form>
    </Modal>
  );
}

function Submissions() {
  const [filters, setFilters] = useState({ status: "pending", page: 1 });
  const list = useLoad(() => api.get("admin/task-submissions", { ...filters, limit: 20 }), [filters]);
  const [busy, run] = useAction();
  const setStatus = async (s, status) => {
    await run(() => api.patch(`admin/task-submissions/${s._id}/status`, { status }), status === "approved" ? "Approved — points awarded" : "Submission updated");
    list.reload();
  };
  return (
    <>
      <div className="filters">
        <select value={filters.status} onChange={(e) => setFilters({ status: e.target.value, page: 1 })}>
          <option value="">All</option>
          {["pending", "approved", "rejected"].map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>
      <Loading state={list}>
        <Table
          rows={list.data?.submissions}
          empty="No submissions."
          columns={[
            { label: "Student", render: (s) => (<div>{s.user?.full_name || "Deleted account"}<div className="muted small">{s.user?.email}</div></div>) },
            { label: "Task", render: (s) => (<div>{s.task?.title}<div className="muted small">+{s.task?.points} pts</div></div>) },
            { label: "Proof", render: (s) => (s.link ? <a href={s.link} target="_blank" rel="noreferrer noopener">Open link</a> : "—") },
            { label: "Status", render: (s) => <Badge value={s.status} /> },
            { label: "Submitted", render: (s) => fmtDate(s.createdAt) },
            { label: "", render: (s) => (
              <div className="row">
                {s.status !== "approved" && <button className="btn btn-small btn-primary" disabled={busy} onClick={() => setStatus(s, "approved")}>Approve</button>}
                {s.status !== "rejected" && <button className="btn btn-small btn-danger" disabled={busy} onClick={() => setStatus(s, "rejected")}>Reject</button>}
              </div>
            ) },
          ]}
        />
        <Pager page={list.data?.page} totalPages={list.data?.totalPages} onChange={(page) => setFilters({ ...filters, page })} />
      </Loading>
    </>
  );
}
