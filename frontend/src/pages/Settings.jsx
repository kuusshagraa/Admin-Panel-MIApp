import { useEffect, useState } from "react";
import { api } from "../api.js";
import { Card, Loading, Page, confirmAction, useAction, useLoad } from "../ui.jsx";

// Friendly labels for known settings; anything else shows its key.
const LABELS = {
  "app.maintenance.enabled": "Maintenance flag",
  "app.maintenance.blockApi": "Block the app (returns 503 to students)",
  "app.maintenance.title": "Maintenance title",
  "app.maintenance.message": "Maintenance message",
  "app.supportEmail": "Support email",
  "features.registration": "New sign-ups",
  "features.placeSuggestions": "Place suggestions",
  "features.qrScanning": "QR scanning at venues",
  "features.locationReporting": "Location sharing",
  "features.spinWheel": "Spin the wheel",
  "booking.geofenceEnforced": "Require being near the venue to book",
  "booking.geofenceRadiusBonusM": "Extra booking radius for every event (metres)",
  "booking.maxPerUser": "Max bookings per student (0 = no limit)",
  "booking.cancelCutoffMinutesBeforeStart": "Stop cancellations this many minutes before start (0 = any time)",
  "booking.waitlistPromotionWindowMinutes": "Minutes a promoted student has to confirm",
  "points.prThreshold": "Points needed to become a PR candidate",
  "points.spinWheelWeights": "Spin-wheel odds (8 weights, wheel order)",
  "points.spinWheelDailyLimit": "One spin per day",
  "passes.releaseAt": "Pass release date and time (IST)",
};

// Release time is typed and shown in IST, saved as a UTC timestamp.
const IST_MS = 330 * 60 * 1000;
const toIstInput = (iso) => (iso ? new Date(new Date(iso).getTime() + IST_MS).toISOString().slice(0, 16) : "");
const fromIstInput = (text) => (text ? new Date(`${text}:00+05:30`).toISOString() : null);

const getIn = (obj, path) => path.reduce((o, k) => o?.[k], obj);
const setIn = (obj, path, value) => {
  const copy = Array.isArray(obj) ? [...obj] : { ...obj };
  const [head, ...rest] = path;
  copy[head] = rest.length ? setIn(obj?.[head] ?? {}, rest, value) : value;
  return copy;
};

function Editor({ group, value, defaults, path = [], onChange }) {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return (
      <div className="stack">
        {Object.keys(value).map((key) => (
          <Editor key={key} group={group} value={value[key]} defaults={defaults?.[key]} path={[...path, key]} onChange={onChange} />
        ))}
      </div>
    );
  }
  const id = [group, ...path].join(".");
  const label = LABELS[id] || path.join(" › ").replace(/([a-z])([A-Z])/g, "$1 $2");
  const changed = JSON.stringify(value) !== JSON.stringify(defaults);
  const tag = changed ? <span className="badge badge-warn" title={`Default: ${JSON.stringify(defaults)}`}>changed</span> : null;

  if (id === "passes.releaseAt") {
    return (
      <label className="field">
        <span className="field-label">{label} {tag}</span>
        <div className="row">
          <input type="datetime-local" value={toIstInput(value)} onChange={(e) => onChange(path, fromIstInput(e.target.value))} style={{ maxWidth: 260 }} />
          <span className="muted small">IST</span>
          {value && <button type="button" className="btn btn-small" onClick={() => onChange(path, null)}>Clear</button>}
        </div>
        <span className="field-hint">
          {!value ? "No release date: passes show as soon as they are issued."
            : new Date(value) <= new Date() ? "Released: attendees can see their passes."
            : "Until then the app shows “No passes have been released yet.”"}
        </span>
      </label>
    );
  }

  if (typeof value === "boolean") {
    return (
      <label className="check">
        <input type="checkbox" checked={value} onChange={(e) => onChange(path, e.target.checked)} />
        <span>{label}</span> {tag}
      </label>
    );
  }
  if (Array.isArray(value)) {
    return (
      <label className="field">
        <span className="field-label">{label} {tag}</span>
        <input
          defaultValue={value.join(", ")}
          onBlur={(e) => onChange(path, e.target.value.split(",").map((v) => Number(v.trim())).filter((v) => !Number.isNaN(v)))}
        />
        <span className="field-hint">Comma-separated numbers.</span>
      </label>
    );
  }
  if (typeof value === "number") {
    return (
      <label className="field">
        <span className="field-label">{label} {tag}</span>
        <input type="number" value={value} onChange={(e) => onChange(path, e.target.value === "" ? 0 : Number(e.target.value))} style={{ maxWidth: 220 }} />
      </label>
    );
  }
  return (
    <label className="field">
      <span className="field-label">{label} {tag}</span>
      {String(value).length > 60 ? (
        <textarea value={value ?? ""} onChange={(e) => onChange(path, e.target.value)} />
      ) : (
        <input value={value ?? ""} onChange={(e) => onChange(path, e.target.value)} />
      )}
    </label>
  );
}

function GroupCard({ group, value, defaults, onSaved }) {
  const [draft, setDraft] = useState(value);
  const [busy, run] = useAction();
  useEffect(() => setDraft(value), [value]);
  const dirty = JSON.stringify(draft) !== JSON.stringify(value);

  const save = async () => {
    if (group.key === "app" && draft?.maintenance?.blockApi && !value?.maintenance?.blockApi) {
      if (!confirmAction("Blocking the app stops every student (and App Review) from using it until you turn it off. Continue?")) return;
    }
    const ok = await run(() => api.put(`app-config/${group.key}`, { value: draft }), `${group.label} saved — live in the app now`);
    if (ok) onSaved();
  };
  const reset = async () => {
    if (!confirmAction(`Reset "${group.label}" to the defaults?`)) return;
    const ok = await run(() => api.post(`app-config/${group.key}/reset`), `${group.label} reset`);
    if (ok) onSaved();
  };

  return (
    <Card
      title={group.label}
      actions={<>
        <button className="btn btn-small" disabled={busy} onClick={reset}>Reset to defaults</button>
        <button className="btn btn-small btn-primary" disabled={busy || !dirty} onClick={save}>Save</button>
      </>}
    >
      <p className="muted small">{group.help}</p>
      <Editor group={group.key} value={draft} defaults={defaults} onChange={(path, v) => setDraft((d) => setIn(d, path, v))} />
      {dirty && <div className="notice">Unsaved changes.</div>}
    </Card>
  );
}

export default function Settings() {
  const config = useLoad(() => api.get("app-config/admin"));
  const d = config.data;
  return (
    <Page title="App settings" subtitle="Enforced by the backend on every request, so changes reach the installed app immediately, without an app update.">
      <Loading state={config}>
        {d && (
          <div className="stack">
            {d.groups.map((group) => (
              <GroupCard key={group.key} group={group} value={getIn(d.config, [group.key])} defaults={d.defaults?.[group.key]} onSaved={config.reload} />
            ))}
          </div>
        )}
      </Loading>
    </Page>
  );
}
