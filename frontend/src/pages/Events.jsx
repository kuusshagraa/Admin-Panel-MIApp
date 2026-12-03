import { useState } from "react";
import { api } from "../api.js";
import MapLocationFields from "../MapLocationFields.jsx";
import {
  Badge, Card, Field, Loading, Modal, Page, Pager, Table,
  confirmAction, fmtDate, fromLocalInput, toLocalInput, useAction, useLoad,
} from "../ui.jsx";

// Fallback only: the backend sends its own category list with every page of
// events, so a category added there shows up here without rebuilding the panel.
const CATEGORIES = ["music", "concert", "comedy", "dance", "art", "talk", "other"];
const STATUSES = ["upcoming", "booking_open", "booking_closed", "housefull", "completed"];
// IIT Bombay campus centre, used as the default pin for new events.
const CAMPUS = { lat: 19.1334, lng: 72.9133 };
const GUIDELINES_EXAMPLE = ["Reach the venue 15 minutes early", "Carry your college ID", "Entry from Gate 2"].join("\n");

const blank = () => ({
  name: "", description: "", category: "music", venue: "",
  lat: String(CAMPUS.lat), lng: String(CAMPUS.lng),
  startTime: "", endTime: "", capacity: "100", geofenceRadius: "100",
  bookingOpenTime: "", bookingCloseTime: "", imageUrl: "", status: "booking_open",
  guidelines: "", featured: false, popular: false,
});

const fromEvent = (e) => ({
  name: e.name || "", description: e.description || "", category: e.category || "other", venue: e.venue || "",
  lat: String(e.coords?.lat ?? ""), lng: String(e.coords?.lng ?? ""),
  startTime: toLocalInput(e.startTime), endTime: toLocalInput(e.endTime),
  capacity: String(e.capacity ?? ""), geofenceRadius: String(e.geofenceRadius ?? ""),
  bookingOpenTime: toLocalInput(e.bookingOpenTime), bookingCloseTime: toLocalInput(e.bookingCloseTime),
  imageUrl: e.imageUrl || "", status: e.status || "upcoming",
  guidelines: e.guidelines || "", featured: Boolean(e.featured), popular: Boolean(e.popular),
});

const toPayload = (f, editing) => ({
  name: f.name.trim(),
  description: f.description,
  category: f.category,
  venue: f.venue.trim(),
  coords: { lat: Number(f.lat), lng: Number(f.lng) },
  startTime: fromLocalInput(f.startTime),
  endTime: fromLocalInput(f.endTime),
  capacity: Number(f.capacity),
  geofenceRadius: f.geofenceRadius === "" ? undefined : Number(f.geofenceRadius),
  bookingOpenTime: fromLocalInput(f.bookingOpenTime),
  bookingCloseTime: fromLocalInput(f.bookingCloseTime),
  imageUrl: f.imageUrl.trim() || (editing ? null : undefined),
  guidelines: f.guidelines.trim(),
  featured: f.featured,
  popular: f.popular,
  ...(editing ? { status: f.status } : {}),
});

export default function Events() {
  const [filters, setFilters] = useState({ q: "", status: "", category: "", page: 1 });
  const list = useLoad(() => api.get("festival-admin/events", { ...filters, limit: 50 }), [filters]);
  const [editing, setEditing] = useState(null); // {event?} | null
  const [liveFor, setLiveFor] = useState(null);
  const [notifyFor, setNotifyFor] = useState(null);
  const [busy, run] = useAction();
  const categories = list.data?.categories?.length ? list.data.categories : CATEGORIES;

  const remove = async (event) => {
    const booked = event.bookingCount ? ` It has ${event.bookingCount} booking(s), which will be cancelled.` : "";
    if (!confirmAction(`Delete "${event.name}"?${booked} This cannot be undone.`)) return;
    await run(() => api.del(`festival-admin/events/${event._id}`, { force: true }), "Event deleted");
    list.reload();
  };

  return (
    <Page
      title="Events"
      subtitle="Everything students can book. Changes reach the app immediately."
      actions={<button className="btn btn-primary" onClick={() => setEditing({})}>New event</button>}
    >
      <div className="filters">
        <input placeholder="Search name or venue" value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value, page: 1 })} />
        <select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value, page: 1 })}>
          <option value="">All statuses</option>
          {STATUSES.map((s) => <option key={s} value={s}>{s.replace("_", " ")}</option>)}
        </select>
        <select value={filters.category} onChange={(e) => setFilters({ ...filters, category: e.target.value, page: 1 })}>
          <option value="">All categories</option>
          {categories.map((c) => <option key={c}>{c}</option>)}
        </select>
      </div>

      <Loading state={list}>
        <Table
          rows={list.data?.events}
          empty="No events match."
          columns={[
            { label: "Event", render: (e) => (<div><strong>{e.name}</strong><div className="muted small">{e.venue} · {e.category}</div></div>) },
            { label: "Starts", render: (e) => fmtDate(e.startTime) },
            { label: "Status", render: (e) => <Badge value={e.status} /> },
            { label: "Home", render: (e) => (e.featured || e.popular)
              ? <div className="row">{e.featured && <Badge value="carousel" tone="good" />}{e.popular && <Badge value="popular" tone="good" />}</div>
              : <span className="muted small">—</span> },
            { label: "Seats", render: (e) => `${e.remaining ?? "—"} / ${e.capacity}` },
            { label: "Booked", key: "bookingCount" },
            { label: "Waitlist", key: "waitlistCount" },
            { label: "Content", render: (e) => (!e.description?.trim() || /placeholder/i.test(e.imageUrl || "")) ? <Badge value="needs content" tone="warn" /> : <Badge value="ok" tone="good" /> },
            { label: "", render: (e) => (
              <div className="row">
                <button className="btn btn-small" onClick={() => setEditing({ event: e })}>Edit</button>
                <button className="btn btn-small" onClick={() => setLiveFor(e)}>Live</button>
                <button className="btn btn-small" onClick={() => setNotifyFor(e)}>Notify nearby</button>
                <button className="btn btn-small btn-danger" disabled={busy} onClick={() => remove(e)}>Delete</button>
              </div>
            ) },
          ]}
        />
        <Pager page={list.data?.page} totalPages={list.data?.totalPages} onChange={(page) => setFilters({ ...filters, page })} />
      </Loading>

      {editing && <EventForm event={editing.event} categories={categories} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); list.reload(); }} />}
      {liveFor && <LiveModal event={liveFor} onClose={() => setLiveFor(null)} />}
      {notifyFor && <NotifyNearby event={notifyFor} onClose={() => setNotifyFor(null)} />}
    </Page>
  );
}

function EventForm({ event, categories = CATEGORIES, onClose, onSaved }) {
  const [form, setForm] = useState(() => (event ? fromEvent(event) : blank()));
  const [busy, run] = useAction();
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.type === "checkbox" ? e.target.checked : e.target.value });

  const save = async (e) => {
    e.preventDefault();
    const payload = toPayload(form, Boolean(event));
    const ok = await run(
      () => (event ? api.patch(`festival-admin/events/${event._id}`, payload) : api.post("coordinator/event", payload)),
      event ? "Event updated" : "Event created"
    );
    if (ok) onSaved();
  };

  return (
    <Modal title={event ? `Edit ${event.name}` : "New event"} onClose={onClose} wide>
      <form className="form-grid" onSubmit={save}>
        <Field label="Name"><input value={form.name} onChange={set("name")} required maxLength={120} /></Field>
        <Field label="Venue"><input value={form.venue} onChange={set("venue")} required /></Field>
        <Field label="Description" full hint="Shown on the event page. App Review rejects empty or test text.">
          <textarea value={form.description} onChange={set("description")} />
        </Field>
        <Field label="Ticket guidelines" full hint="Shown on the booked ticket, under the event name and above the QR code. One guideline per line.">
          <textarea value={form.guidelines} onChange={set("guidelines")} rows={4} maxLength={2000} placeholder={GUIDELINES_EXAMPLE} />
        </Field>
        <Field label="Home screen" full hint="Carousel = the big swipeable cards at the top of Home. Popular = the Popular events row. Events for you shows a random mix of all events.">
          <div className="row">
            <label className="row"><input type="checkbox" checked={form.featured} onChange={set("featured")} /> Show in the top carousel</label>
            <label className="row"><input type="checkbox" checked={form.popular} onChange={set("popular")} /> Show in Popular events</label>
          </div>
        </Field>
        <Field label="Category">
          <select value={form.category} onChange={set("category")}>{categories.map((c) => <option key={c}>{c}</option>)}</select>
        </Field>
        {event && (
          <Field label="Status">
            <select value={form.status} onChange={set("status")}>{STATUSES.map((s) => <option key={s} value={s}>{s.replace("_", " ")}</option>)}</select>
          </Field>
        )}
        <Field label="Starts"><input type="datetime-local" value={form.startTime} onChange={set("startTime")} required /></Field>
        <Field label="Ends"><input type="datetime-local" value={form.endTime} onChange={set("endTime")} required /></Field>
        <Field label="Booking opens" hint="Blank = now"><input type="datetime-local" value={form.bookingOpenTime} onChange={set("bookingOpenTime")} /></Field>
        <Field label="Booking closes" hint="Blank = when the event starts"><input type="datetime-local" value={form.bookingCloseTime} onChange={set("bookingCloseTime")} /></Field>
        <Field label="Capacity" hint={event ? "Can't go below seats already booked." : undefined}><input type="number" min="1" value={form.capacity} onChange={set("capacity")} required /></Field>
        <Field label="Booking radius (metres)" hint="Students must be this close to the venue to book."><input type="number" min="0" value={form.geofenceRadius} onChange={set("geofenceRadius")} /></Field>
        <MapLocationFields value={form} setValue={setForm} venueField="venue" />
        <Field label="Image URL" full hint="HTTPS image (Cloudinary). Leave blank for the default artwork.">
          <input type="url" value={form.imageUrl} onChange={set("imageUrl")} placeholder="https://res.cloudinary.com/…" />
        </Field>
        {form.imageUrl && <img src={form.imageUrl} alt="" style={{ maxHeight: 140, borderRadius: 8 }} className="field-full" />}
        <div className="form-actions">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy}>{busy ? "Saving…" : "Save"}</button>
        </div>
      </form>
    </Modal>
  );
}

function LiveModal({ event, onClose }) {
  const live = useLoad(() => api.get(`coordinator/event/${event._id}/live`));
  const [count, setCount] = useState(1);
  const [busy, run] = useAction();
  const s = live.data;
  return (
    <Modal title={`Live: ${event.name}`} onClose={onClose}>
      <Loading state={live}>
        {s && (
          <div className="grid-stats">
            <div className="stat"><span className="muted">Inside now</span><strong>{s.currentOccupancy}</strong></div>
            <div className="stat"><span className="muted">Seats left</span><strong>{s.remaining}/{s.capacity}</strong></div>
            <div className="stat"><span className="muted">Booked</span><strong>{s.confirmedBookings}</strong></div>
            <div className="stat"><span className="muted">Checked in</span><strong>{s.checkedIn}</strong></div>
            <div className="stat"><span className="muted">Waitlist</span><strong>{s.waitlistCount}</strong></div>
          </div>
        )}
      </Loading>
      <Card title="Promote from waitlist">
        <div className="row">
          <input type="number" min="1" max="100" value={count} onChange={(e) => setCount(e.target.value)} style={{ width: 90 }} />
          <button className="btn" disabled={busy} onClick={async () => { await run(() => api.post("coordinator/waitlist/promote", { eventId: event._id, count: Number(count) }), "Waitlist promoted"); live.reload(); }}>Promote</button>
        </div>
        <p className="muted small">Promoted students get 10 minutes (see App settings) to confirm their seat.</p>
      </Card>
      <button className="btn" onClick={live.reload}>Refresh</button>
    </Modal>
  );
}

// What happened to a nearby send, in plain words.
export function describeNearbyResult(status) {
  if (!status) return null;
  const r = status.result || {};
  switch (status.state) {
    case "completed":
      if (r.sent > 0) {
        return { tone: "good", text: `Sent to ${r.sent} student${r.sent === 1 ? "" : "s"} near the venue.${r.failed ? ` ${r.failed} could not be reached.` : ""}` };
      }
      if (!r.candidates) {
        return { tone: "warn", text: `Nobody was notified: no student has shared their location within ${r.radiusMeters ?? "the"} m of this venue in the last ${r.maxAgeMinutes ?? 30} minutes. Students only appear here while they are on campus with the app, signed in and location allowed.` };
      }
      if (!r.eligible) {
        return { tone: "warn", text: `Nobody was notified: ${r.candidates} student${r.candidates === 1 ? " was" : "s were"} near the venue earlier, but not in the last ${r.maxAgeMinutes ?? 30} minutes.` };
      }
      if (!r.withToken) {
        return { tone: "warn", text: `Nobody was notified: the ${r.eligible} student${r.eligible === 1 ? "" : "s"} nearby have not allowed notifications.` };
      }
      return { tone: "error", text: `Sending failed for all ${r.withToken} student${r.withToken === 1 ? "" : "s"} nearby. Try again shortly.` };
    case "failed":
      return { tone: "error", text: `Sending failed: ${status.failedReason || "unknown error"}.` };
    case "unknown":
      return { tone: "warn", text: "No result available for this send." };
    default:
      return { tone: "info", text: "Sending… finding students near the venue." };
  }
}

function NotifyNearby({ event, onClose }) {
  const [form, setForm] = useState({ title: event.name, body: `${event.name} is starting soon at ${event.venue}.`, radiusMeters: 500 });
  const [busy, run] = useAction();
  const [status, setStatus] = useState(null);
  const send = async (e) => {
    e.preventDefault();
    const res = await run(() => api.post("coordinator/notify/nearby", { eventId: event._id, ...form, radiusMeters: Number(form.radiusMeters) }));
    const jobId = res?.data?.jobId;
    if (!jobId) return;
    setStatus({ state: "waiting" });
    // The send runs in the background: check its result for up to 30 s.
    for (let i = 0; i < 20; i++) {
      await new Promise((r) => setTimeout(r, 1500));
      try {
        const next = await api.get(`coordinator/notify/nearby/${jobId}`);
        setStatus(next);
        if (["completed", "failed", "unknown"].includes(next?.state)) return;
      } catch {
        /* keep waiting */
      }
    }
    setStatus({ state: "slow" });
  };
  const outcome = status?.state === "slow"
    ? { tone: "info", text: "Still sending. It continues in the background; check again later." }
    : describeNearbyResult(status);
  const sending = status && !["completed", "failed", "unknown", "slow"].includes(status.state);
  return (
    <Modal title="Notify students near this event" onClose={onClose}>
      <form className="stack" onSubmit={send}>
        <Field label="Title"><input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required maxLength={80} /></Field>
        <Field label="Message"><textarea value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} required maxLength={240} /></Field>
        <Field label="Radius (metres)"><input type="number" min="50" value={form.radiusMeters} onChange={(e) => setForm({ ...form, radiusMeters: e.target.value })} /></Field>
        <p className="muted small">Goes only to students who allowed notifications and whose location in the last 30 minutes is inside the radius.</p>
        {outcome && <div className={`notice ${outcome.tone === "warn" ? "" : `notice-${outcome.tone}`}`} role="status" aria-live="polite">{outcome.text}</div>}
        <div className="form-actions">
          <button type="button" className="btn" onClick={onClose}>{status ? "Close" : "Cancel"}</button>
          <button className="btn btn-primary" disabled={busy || sending}>{status ? "Send again" : "Send"}</button>
        </div>
      </form>
    </Modal>
  );
}
