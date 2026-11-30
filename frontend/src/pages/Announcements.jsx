import { useState } from "react";
import { api } from "../api.js";
import { useClubOptions } from "../hooks.js";
import { Badge, Field, Loading, Modal, Page, Table, confirmAction, fmtDate, useAction, useLoad } from "../ui.jsx";

export default function Announcements() {
  const clubs = useClubOptions();
  const [type, setType] = useState("");
  const list = useLoad(() => api.get("festival-admin/announcements", { type }), [type]);
  const [editing, setEditing] = useState(null);
  const [busy, run] = useAction();

  const remove = async (a) => {
    if (!confirmAction(`Delete "${a.title}"?`)) return;
    await run(() => api.del(`festival-admin/announcements/${a._id}`), "Announcement deleted");
    list.reload();
  };

  return (
    <Page
      title="Announcements"
      subtitle="Shown on the app's Notifications screen. To also send a push alert, use Push notifications."
      actions={<button className="btn btn-primary" onClick={() => setEditing({})}>New announcement</button>}
    >
      <div className="filters">
        <select value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">All</option>
          <option value="global">Everyone</option>
          <option value="club">One club</option>
        </select>
      </div>
      <Loading state={list}>
        <Table
          rows={list.data}
          empty="No announcements. App Review will see an empty Notifications screen."
          columns={[
            { label: "Title", render: (a) => (<div><strong>{a.title}</strong><div className="muted small clamp">{a.content}</div></div>) },
            { label: "Audience", render: (a) => a.type === "club" ? <Badge value={a.club?.name || "club"} tone="plain" /> : <Badge value="everyone" tone="good" /> },
            { label: "Published", render: (a) => fmtDate(a.createdAt) },
            { label: "", render: (a) => (
              <div className="row">
                <button className="btn btn-small" onClick={() => setEditing({ item: a })}>Edit</button>
                <button className="btn btn-small btn-danger" disabled={busy} onClick={() => remove(a)}>Delete</button>
              </div>
            ) },
          ]}
        />
      </Loading>
      {editing && (
        <AnnouncementForm item={editing.item} clubs={clubs.data || []} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); list.reload(); }} />
      )}
    </Page>
  );
}

function AnnouncementForm({ item, clubs, onClose, onSaved }) {
  const [f, setF] = useState({
    title: item?.title || "", content: item?.content || "", type: item?.type || "global",
    clubId: item?.club?._id || item?.club || "",
  });
  const [busy, run] = useAction();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const save = async (e) => {
    e.preventDefault();
    const body = { title: f.title, content: f.content, type: f.type, ...(f.type === "club" ? { clubId: f.clubId } : {}) };
    const ok = await run(() => (item ? api.patch(`festival-admin/announcements/${item._id}`, body) : api.post("festival-admin/announcements", body)), item ? "Announcement updated" : "Announcement published");
    if (ok) onSaved();
  };
  return (
    <Modal title={item ? "Edit announcement" : "New announcement"} onClose={onClose}>
      <form className="stack" onSubmit={save}>
        <Field label="Title"><input value={f.title} onChange={set("title")} required maxLength={120} /></Field>
        <Field label="Message"><textarea value={f.content} onChange={set("content")} required /></Field>
        <Field label="Audience">
          <select value={f.type} onChange={set("type")}>
            <option value="global">Everyone</option>
            <option value="club">Members of one club</option>
          </select>
        </Field>
        {f.type === "club" && (
          <Field label="Club">
            <select value={f.clubId} onChange={set("clubId")} required>
              <option value="">Choose a club</option>
              {clubs.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
            </select>
          </Field>
        )}
        <div className="form-actions">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy}>{item ? "Save" : "Publish"}</button>
        </div>
      </form>
    </Modal>
  );
}
