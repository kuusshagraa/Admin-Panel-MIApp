import { useState } from "react";
import { api } from "../api.js";
import { Badge, Field, Loading, Modal, Page, Table, confirmAction, useAction, useLoad } from "../ui.jsx";

export default function Clubs() {
  const list = useLoad(() => api.get("festival-admin/clubs"));
  const [editing, setEditing] = useState(null);
  const [busy, run] = useAction();

  const remove = async (club) => {
    if (!confirmAction(`Delete ${club.name}? Its community posts are deleted too.`)) return;
    await run(() => api.del(`festival-admin/clubs/${club._id}`, { force: true }), "Club deleted");
    list.reload();
  };

  return (
    <Page title="Clubs" subtitle="Community clubs (posts) and task genres." actions={<button className="btn btn-primary" onClick={() => setEditing({})}>New club</button>}>
      <Loading state={list}>
        <Table
          rows={list.data}
          columns={[
            { label: "Club", render: (c) => (
              <div className="row">
                {c.logo && <img src={c.logo} alt="" width="32" height="32" style={{ borderRadius: 6, objectFit: "cover" }} />}
                <div><strong>{c.name}</strong><div className="muted small clamp">{c.description}</div></div>
              </div>
            ) },
            { label: "Type", render: (c) => <Badge value={c.club_type} tone="plain" /> },
            { label: "Members", key: "memberCount" },
            { label: "", render: (c) => (
              <div className="row">
                <button className="btn btn-small" onClick={() => setEditing({ club: c })}>Edit</button>
                <button className="btn btn-small btn-danger" disabled={busy} onClick={() => remove(c)}>Delete</button>
              </div>
            ) },
          ]}
        />
      </Loading>
      {editing && <ClubForm club={editing.club} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); list.reload(); }} />}
    </Page>
  );
}

function ClubForm({ club, onClose, onSaved }) {
  const [f, setF] = useState({ name: club?.name || "", description: club?.description || "", logo: club?.logo || "", club_type: club?.club_type || "community", slug: club?.slug || "" });
  const [busy, run] = useAction();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const save = async (e) => {
    e.preventDefault();
    const body = { ...f, slug: f.slug.trim() || undefined };
    const ok = await run(() => (club ? api.patch(`festival-admin/clubs/${club._id}`, body) : api.post("festival-admin/clubs", body)), "Club saved");
    if (ok) onSaved();
  };
  return (
    <Modal title={club ? `Edit ${club.name}` : "New club"} onClose={onClose}>
      <form className="form-grid" onSubmit={save}>
        <Field label="Name"><input value={f.name} onChange={set("name")} required /></Field>
        <Field label="Type">
          <select value={f.club_type} onChange={set("club_type")}>
            <option value="community">Community (posts)</option>
            <option value="task">Task genre</option>
          </select>
        </Field>
        <Field label="Description" full><textarea value={f.description} onChange={set("description")} /></Field>
        <Field label="Logo URL" full><input value={f.logo} onChange={set("logo")} /></Field>
        <Field label="Slug" hint="Optional. Generated from the name if blank."><input value={f.slug} onChange={set("slug")} /></Field>
        <div className="form-actions">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy}>Save</button>
        </div>
      </form>
    </Modal>
  );
}
