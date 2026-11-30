import { useState } from "react";
import { api } from "../api.js";
import { Badge, Field, Loading, Modal, Page, Table, confirmAction, useAction, useLoad } from "../ui.jsx";

export default function Installations() {
  const list = useLoad(() => api.get("festival-admin/installations"));
  const [editing, setEditing] = useState(null);
  const [busy, run] = useAction();

  const toggle = async (item) => {
    await run(() => api.patch(`installations/${item._id}`, { active: !item.active }), item.active ? "Hidden from the map" : "Shown on the map");
    list.reload();
  };
  const remove = async (item) => {
    if (!confirmAction(`Delete ${item.name}?`)) return;
    await run(() => api.del(`installations/${item._id}`), "Installation deleted");
    list.reload();
  };

  return (
    <Page title="Map installations" subtitle="Art and points of interest pinned on the festival map. No booking." actions={<button className="btn btn-primary" onClick={() => setEditing({})}>Add installation</button>}>
      <Loading state={list}>
        <Table
          rows={list.data}
          empty="No installations yet."
          columns={[
            { label: "Name", render: (i) => (<div><strong>{i.name}</strong><div className="muted small clamp">{i.description}</div></div>) },
            { label: "Location", render: (i) => i.coords ? `${i.coords.lat}, ${i.coords.lng}` : "—" },
            { label: "Status", render: (i) => <Badge value={i.active === false ? "inactive" : "active"} /> },
            { label: "", render: (i) => (
              <div className="row">
                <button className="btn btn-small" onClick={() => setEditing({ item: i })}>Edit</button>
                <button className="btn btn-small" disabled={busy} onClick={() => toggle(i)}>{i.active === false ? "Show" : "Hide"}</button>
                <button className="btn btn-small btn-danger" disabled={busy} onClick={() => remove(i)}>Delete</button>
              </div>
            ) },
          ]}
        />
      </Loading>
      {editing && <InstallationForm item={editing.item} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); list.reload(); }} />}
    </Page>
  );
}

function InstallationForm({ item, onClose, onSaved }) {
  const [f, setF] = useState({
    name: item?.name || "", description: item?.description || "",
    lat: String(item?.coords?.lat ?? "19.1334"), lng: String(item?.coords?.lng ?? "72.9133"),
  });
  const [busy, run] = useAction();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const save = async (e) => {
    e.preventDefault();
    const body = { name: f.name, description: f.description, coords: { lat: Number(f.lat), lng: Number(f.lng) } };
    const ok = await run(() => (item ? api.patch(`installations/${item._id}`, body) : api.post("installations", body)), "Saved");
    if (ok) onSaved();
  };
  return (
    <Modal title={item ? `Edit ${item.name}` : "Add installation"} onClose={onClose}>
      <form className="form-grid" onSubmit={save}>
        <Field label="Name" full><input value={f.name} onChange={set("name")} required /></Field>
        <Field label="Description" full><textarea value={f.description} onChange={set("description")} /></Field>
        <Field label="Latitude"><input type="number" step="any" value={f.lat} onChange={set("lat")} required /></Field>
        <Field label="Longitude"><input type="number" step="any" value={f.lng} onChange={set("lng")} required /></Field>
        <div className="form-actions">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy}>Save</button>
        </div>
      </form>
    </Modal>
  );
}
