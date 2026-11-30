import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";
import { Card, Field, Page, confirmAction, useAction } from "../ui.jsx";

export default function Notifications() {
  const [f, setF] = useState({ title: "", body: "", emergency: false });
  const [busy, run] = useAction();
  const [last, setLast] = useState(null);

  const send = async (e) => {
    e.preventDefault();
    const what = f.emergency ? "an EMERGENCY alert" : "a notification";
    if (!confirmAction(`Send ${what} to every student who allowed notifications? This can't be recalled.`)) return;
    const result = await run(() => api.post("coordinator/notify/campus", f), (r) => r?.message || "Sent");
    if (result) {
      setLast(result.data);
      setF({ title: "", body: "", emergency: false });
    }
  };

  return (
    <Page title="Push notifications" subtitle="Alerts on students' lock screens. Use sparingly: App Store rules forbid promotional pushes without opt-in.">
      <div className="grid-2">
        <Card title="Campus-wide">
          <form className="stack" onSubmit={send}>
            <Field label="Title"><input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} required maxLength={80} /></Field>
            <Field label="Message"><textarea value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} required maxLength={240} /></Field>
            <label className="check"><input type="checkbox" checked={f.emergency} onChange={(e) => setF({ ...f, emergency: e.target.checked })} /> Emergency broadcast (safety only)</label>
            <div className="form-actions"><button className="btn btn-primary" disabled={busy}>Send to everyone</button></div>
          </form>
          {last && <div className="notice notice-good">Sent. {typeof last === "object" ? Object.entries(last).map(([k, v]) => `${k}: ${v}`).join(", ") : ""}</div>}
        </Card>
        <Card title="Other ways to reach students">
          <ul className="checklist">
            <li>• Near one event: <Link to="/events">Events</Link> → Notify nearby.</li>
            <li>• In-app message without a push: <Link to="/announcements">Announcements</Link>.</li>
            <li>• Seats opening up: waitlisted students are notified automatically when promoted.</li>
          </ul>
          <p className="muted small">Notifications reach iPhones only after the APNs key is uploaded to Firebase.</p>
        </Card>
      </div>
    </Page>
  );
}
