import { Link } from "react-router-dom";
import { api } from "../api.js";
import { Card, Loading, Page, Table, useLoad } from "../ui.jsx";

const LINKS = { event: "/events", places: "/places", announcements: "/announcements", installations: "/installations" };

// Things that live outside this panel but block an App Store submission.
const MANUAL = [
  "Deploy the latest app backend (report/block, review account access, sample passes).",
  "Review login: APP_REVIEW_LOGIN_ENABLED=true, a six-digit APP_REVIEW_CODE and an APP_REVIEW_EXPIRES_AT at least three weeks away.",
  "Push: APNs key uploaded to Firebase and Push Notifications enabled for org.moodi.app.moodiApp.",
  "Website: privacy policy updated, a real /support page, and /delete-account says Profile → Account → Delete account.",
  "If points can win prizes: publish official rules and link them from the app.",
  "App Store Connect: rename the app to Mood Indigo, accept the agreement, new screenshots, privacy labels, age rating, review notes.",
  "Keep maintenance mode off and every feature switch on while the app is in review (App settings).",
];

export default function Readiness() {
  const audit = useLoad(() => api.get("festival-admin/content-audit"));
  const settings = useLoad(() => api.get("app-config/admin"));
  const features = settings.data?.config?.features || {};
  const off = Object.entries(features).filter(([, on]) => on === false).map(([k]) => k);
  const maintenance = settings.data?.config?.app?.maintenance;

  return (
    <Page title="App Store readiness" subtitle="Checks App Review is likely to notice. Fix everything here before submitting." actions={<button className="btn" onClick={() => { audit.reload(); settings.reload(); }}>Re-check</button>}>
      <Card title="Placeholder and empty content (Guideline 2.1)">
        <Loading state={audit}>
          {audit.data && (
            <>
              <p className="muted">Checked {audit.data.checkedEvents} events. Places: {audit.data.counts.places}, announcements: {audit.data.counts.announcements}, installations: {audit.data.counts.installations}.</p>
              {audit.data.issues.length === 0 ? (
                <div className="notice notice-good">No placeholder content found.</div>
              ) : (
                <Table
                  rowKey={(r) => `${r.kind}-${r.id}-${r.problem}`}
                  rows={audit.data.issues}
                  columns={[
                    { label: "Item", key: "name" },
                    { label: "Problem", key: "problem" },
                    { label: "", render: (r) => <Link to={LINKS[r.kind] || "/"}>Fix</Link> },
                  ]}
                />
              )}
            </>
          )}
        </Loading>
      </Card>

      <Card title="Reviewer access">
        <Loading state={settings}>
          <ul className="checklist">
            <li>{maintenance?.blockApi ? "❌" : "✅"} Maintenance mode is {maintenance?.blockApi ? "blocking the app" : "off"}.</li>
            <li>{off.length ? "❌" : "✅"} {off.length ? `Switched off: ${off.join(", ")}` : "All features are switched on."}</li>
          </ul>
          <p className="muted small">Change these under <Link to="/settings">App settings</Link>.</p>
        </Loading>
      </Card>

      <Card title="Outside this panel">
        <ul className="checklist">
          {MANUAL.map((item) => <li key={item}>☐ {item}</li>)}
        </ul>
      </Card>
    </Page>
  );
}
