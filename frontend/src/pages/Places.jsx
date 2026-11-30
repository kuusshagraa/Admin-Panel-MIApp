import { useState } from "react";
import { api } from "../api.js";
import { Badge, Field, Loading, Modal, Page, Table, Tabs, confirmAction, useAction, useLoad } from "../ui.jsx";

const CATEGORIES = ["food", "monument", "shopping", "nature", "entertainment"];

export default function Places() {
  const [tab, setTab] = useState("all");
  const list = useLoad(() => api.get("festival-admin/places", tab === "pending" ? { approved: false } : {}), [tab]);
  const [editing, setEditing] = useState(null);
  const [busy, run] = useAction();
  const places = list.data?.places || [];
  const pending = places.filter((p) => !p.approved);

  const approve = async (p) => {
    await run(() => api.post("festival-admin/places/approve", { placeId: p._id }), `${p.name} is live`);
    list.reload();
  };
  const remove = async (p) => {
    if (!confirmAction(`Delete ${p.name}?`)) return;
    await run(() => api.del(`festival-admin/places/${p._id}`), "Place deleted");
    list.reload();
  };

  return (
    <Page title="Places" subtitle="Places to visit around campus, including student suggestions." actions={<button className="btn btn-primary" onClick={() => setEditing({})}>Add place</button>}>
      <Tabs tabs={[{ value: "all", label: "All places" }, { value: "pending", label: "Suggestions to review", count: tab === "pending" ? places.length : pending.length }]} value={tab} onChange={setTab} />
      <Loading state={list}>
        <Table
          rows={places}
          empty={tab === "pending" ? "No suggestions waiting." : "No places yet. App Review will see an empty Places screen."}
          columns={[
            { label: "Place", render: (p) => (<div><strong>{p.name}</strong><div className="muted small clamp">{p.description}</div></div>) },
            { label: "Category", key: "category" },
            { label: "Location", render: (p) => p.coords ? `${p.coords.lat.toFixed(5)}, ${p.coords.lng.toFixed(5)}` : "—" },
            { label: "Suggested by", render: (p) => p.addedBy?.full_name || (p.addedBy ? "Student" : "Admin") },
            { label: "Status", render: (p) => <Badge value={p.approved ? "approved" : "pending"} /> },
            { label: "", render: (p) => (
              <div className="row">
                {!p.approved && <button className="btn btn-small btn-primary" disabled={busy} onClick={() => approve(p)}>Approve</button>}
                <button className="btn btn-small" onClick={() => setEditing({ place: p })}>Edit</button>
                <button className="btn btn-small btn-danger" disabled={busy} onClick={() => remove(p)}>Delete</button>
              </div>
            ) },
          ]}
        />
      </Loading>
      {editing && <PlaceForm place={editing.place} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); list.reload(); }} />}
    </Page>
  );
}

function PlaceForm({ place, onClose, onSaved }) {
  const [f, setF] = useState({
    name: place?.name || "", description: place?.description || "", category: place?.category || "food",
    lat: String(place?.coords?.lat ?? "19.1334"), lng: String(place?.coords?.lng ?? "72.9133"),
    distance: place?.distance || "", googleMapsUrl: place?.googleMapsUrl || "", imageUrl: place?.imageUrl || "",
    approved: place ? Boolean(place.approved) : true,
  });
  const [busy, run] = useAction();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  const save = async (e) => {
    e.preventDefault();
    const body = { ...f, coords: { lat: Number(f.lat), lng: Number(f.lng) } };
    delete body.lat; delete body.lng;
    const ok = await run(() => (place ? api.patch(`festival-admin/places/${place._id}`, body) : api.post("festival-admin/places", body)), place ? "Place updated" : "Place added");
    if (ok) onSaved();
  };
  return (
    <Modal title={place ? `Edit ${place.name}` : "Add place"} onClose={onClose} wide>
      <form className="form-grid" onSubmit={save}>
        <Field label="Name"><input value={f.name} onChange={set("name")} required /></Field>
        <Field label="Category"><select value={f.category} onChange={set("category")}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
        <Field label="Description" full><textarea value={f.description} onChange={set("description")} /></Field>
        <Field label="Latitude"><input type="number" step="any" value={f.lat} onChange={set("lat")} required /></Field>
        <Field label="Longitude"><input type="number" step="any" value={f.lng} onChange={set("lng")} required /></Field>
        <Field label="Distance label" hint='e.g. "2 km from Main Gate"'><input value={f.distance} onChange={set("distance")} /></Field>
        <Field label="Map link"><input type="url" value={f.googleMapsUrl} onChange={set("googleMapsUrl")} /></Field>
        <Field label="Image URL" full><input type="url" value={f.imageUrl} onChange={set("imageUrl")} /></Field>
        <label className="check field-full"><input type="checkbox" checked={f.approved} onChange={set("approved")} /> Visible in the app</label>
        <div className="form-actions">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy}>Save</button>
        </div>
      </form>
    </Modal>
  );
}
