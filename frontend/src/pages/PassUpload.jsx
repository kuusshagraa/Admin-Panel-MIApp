import { useState } from "react";
import { api } from "../api.js";
import { passesFromCsv } from "../csv.js";
import { PASS_TYPES } from "../passTypes.js";
import { Card, Field, Page, Table, useAction } from "../ui.jsx";

const BATCH = 100; // the backend takes up to 100 rows per request

// Upload a CSV of who gets a pass (MI number, name, photo link, and the day
// for day passes). Every valid row becomes a verified pass straight away;
// there is no Aadhaar step, shortlist or email any more.
export default function PassUpload({ passType = "day" }) {
  const kind = PASS_TYPES[passType];
  const [text, setText] = useState("");
  const [fileName, setFileName] = useState("");
  const [error, setError] = useState("");
  const [progress, setProgress] = useState(null);
  const [result, setResult] = useState(null);
  const [busy, run] = useAction();

  let preview = null;
  let previewError = "";
  if (text.trim()) {
    try {
      preview = passesFromCsv(text, passType);
    } catch (err) {
      previewError = err.message;
    }
  }

  const readFile = async (file) => {
    setError("");
    setResult(null);
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) return setError("Use a CSV under 5 MB.");
    setFileName(file.name);
    setText(await file.text());
  };

  const downloadExample = () => {
    const url = URL.createObjectURL(new Blob([kind.example + "\n"], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${passType}-passes-example.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const upload = async () => {
    if (!preview?.length) return;
    setError("");
    setResult(null);
    const total = { issued: 0, updated: 0, linked: 0, notLinked: 0, errors: [] };
    const done = await run(async () => {
      for (let i = 0; i < preview.length; i += BATCH) {
        const batch = preview.slice(i, i + BATCH);
        setProgress(`Uploading ${Math.min(i + BATCH, preview.length)} of ${preview.length}…`);
        const res = await api.post("festival-admin/passes/upload", { passType, students: batch.map((r) => r.data) });
        const d = res.data;
        total.issued += d.issued;
        total.updated += d.updated;
        total.linked += d.linked;
        total.notLinked += d.notLinked;
        for (const e of d.errors) total.errors.push({ line: batch[e.index]?.line, message: e.message, mi: batch[e.index]?.data.mi_no });
      }
      return total;
    }, (t) => `${t.issued + t.updated} pass(es) uploaded${t.errors.length ? `, ${t.errors.length} row(s) skipped` : ""}`);
    setProgress(null);
    if (done) setResult(done);
  };

  return (
    <Page
      title={`${kind.name}: upload CSV`}
      subtitle={`${kind.who} Upload who gets a pass and it appears in their app right away. No Aadhaar step, shortlist or email.`}
    >
      <Card title="1. Choose the CSV" actions={<button className="btn btn-small" onClick={downloadExample}>Download example</button>}>
        <p className="muted">{kind.uploadHint} Photo links must start with https:// (a Cloudinary link works). Uploading the same MI number{passType === "day" ? " and day" : ""} again updates that pass's name and photo.</p>
        <input type="file" accept=".csv,text/csv" onChange={(e) => readFile(e.target.files?.[0])} />
        <Field label="Or paste CSV">
          <textarea rows={6} value={text} onChange={(e) => { setText(e.target.value); setFileName(""); setResult(null); }} placeholder={kind.example} />
        </Field>
        {(error || previewError) && <div className="notice notice-error">{error || previewError}</div>}
      </Card>

      {preview && (
        <Card
          title={`2. Check and upload: ${preview.length} row(s)${fileName ? ` from ${fileName}` : ""}`}
          actions={<button className="btn btn-primary" disabled={busy || !preview.length} onClick={upload}>Upload {preview.length} pass(es)</button>}
        >
          {progress && <div className="notice notice-info">{progress}</div>}
          <Table
            rowKey={(r) => r.line}
            rows={preview.slice(0, 8)}
            columns={[
              { label: "Line", render: (r) => r.line, width: 60 },
              { label: "Photo", render: (r) => (r.data.photo_url?.startsWith("https://")
                ? <img src={r.data.photo_url} alt="" width="36" height="36" style={{ borderRadius: 6, objectFit: "cover" }} />
                : <span className="muted small">no https link</span>) },
              { label: "MI no.", render: (r) => r.data.mi_no || "—" },
              { label: "Name", render: (r) => r.data.full_name || "—" },
              passType === "day"
                ? { label: "Day", render: (r) => r.data.day || "—" }
                : { label: "Hostel", render: (r) => r.data.hostel || "—" },
            ]}
          />
          {preview.length > 8 && <div className="muted small">…and {preview.length - 8} more.</div>}
        </Card>
      )}

      {result && (
        <Card title="Result">
          <p>
            <strong>{result.issued}</strong> new pass(es), <strong>{result.updated}</strong> updated.{" "}
            {result.linked} matched an app account and show in the app now.
            {result.notLinked > 0 && ` ${result.notLinked} MI number(s) have no app account yet; their pass appears as soon as they sign up with that MI number.`}
          </p>
          {result.errors.length > 0 && (
            <>
              <div className="notice notice-error">{result.errors.length} row(s) were skipped. Fix them in the sheet and upload again; rows already uploaded won't duplicate.</div>
              <Table
                rowKey={(e) => `${e.line}-${e.message}`}
                rows={result.errors}
                columns={[
                  { label: "Line", render: (e) => e.line ?? "—", width: 60 },
                  { label: "MI no.", render: (e) => e.mi || "—" },
                  { label: "Problem", render: (e) => e.message },
                ]}
              />
            </>
          )}
        </Card>
      )}
    </Page>
  );
}
