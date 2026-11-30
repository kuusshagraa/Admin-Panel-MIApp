import { useEffect, useRef, useState } from "react";
import { api } from "../api.js";
import { Card, Loading, Page, confirmAction, useAction, useLoad } from "../ui.jsx";
import { PASS_TYPES } from "../passTypes.js";

const MAX_BYTES = 5 * 1024 * 1024;
const TYPES = ["image/png", "image/jpeg", "image/webp"];

// A static 7×7 pattern standing in for the attendee's QR code.
const QR = "1110111100100110111011010101101110010011011001011";

function PassPreview({ artwork, sample = true, kind }) {
  return (
    <div className="pass-preview" aria-label="Pass preview with sample attendee">
      {artwork && <img className="pass-art" src={artwork} alt="" />}
      <div className="pass-watermark" aria-hidden="true">
        {Array.from({ length: 18 }, (_, i) => <div key={i}>MOOD INDIGO • MI-SAMPLE-0001 • MOOD INDIGO • MI-SAMPLE-0001</div>)}
      </div>
      {sample && <div className="pass-sample-strip">PREVIEW • SAMPLE ATTENDEE</div>}
      <div className="pass-panel">
        <div className="pass-id">
          <div className="pass-photo" />
          <div>
            <div style={{ fontSize: 10, opacity: 0.7, letterSpacing: ".1em" }}>{kind.badge} · {kind.validity.toUpperCase()}</div>
            <strong>Aarav Sharma</strong>
            <div style={{ fontSize: 10, opacity: 0.7 }}>MI-SAMPLE-0001</div>
          </div>
        </div>
        <div className="row" style={{ flexWrap: "nowrap" }}>
          <div className="pass-qr">{QR.split("").map((c, i) => <i key={i} className={c === "1" ? "" : "off"} />)}</div>
          <div style={{ fontSize: 11, lineHeight: 1.3 }}><strong>LET THE MEMORIES IN.</strong><br /><span style={{ opacity: 0.7 }}>Show this live pass at the entry gate.</span></div>
        </div>
      </div>
    </div>
  );
}

const readDimensions = (file) =>
  new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight, url });
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("This file isn't a readable image.")); };
    img.src = url;
  });

export default function PassTemplate({ passType = "day" }) {
  const kind = PASS_TYPES[passType];
  const current = useLoad(() => api.get("festival-admin/passes/template", { type: passType }), [passType]);
  const [draft, setDraft] = useState(null); // { file, url, width, height }
  const [problem, setProblem] = useState("");
  const [drag, setDrag] = useState(false);
  const [busy, run] = useAction();
  const input = useRef(null);

  useEffect(() => () => draft?.url && URL.revokeObjectURL(draft.url), [draft]);

  const choose = async (file) => {
    setProblem("");
    if (!file) return;
    if (!TYPES.includes(file.type)) return setProblem("Use a PNG, JPEG or WebP image.");
    if (file.size > MAX_BYTES) return setProblem("The image must be under 5 MB.");
    try {
      const { width, height, url } = await readDimensions(file);
      if (width < 400 || height < 200) {
        URL.revokeObjectURL(url);
        return setProblem(`The image is ${width} × ${height}. It must be at least 400 × 200 pixels.`);
      }
      if (width * height > 20_000_000) {
        URL.revokeObjectURL(url);
        return setProblem("The image is larger than 20 megapixels.");
      }
      setDraft({ file, url, width, height });
    } catch (err) {
      setProblem(err.message);
    }
  };

  const publish = async () => {
    if (!draft) return;
    if (!confirmAction(`Publish this design to every ${kind.single} in the app?`)) return;
    const form = new FormData();
    form.append("artwork", draft.file, draft.file.name);
    const result = await run(() => api.upload(`festival-admin/passes/template?type=${passType}`, form), `${kind.name} template published to the app`);
    if (result) {
      setDraft(null);
      current.reload();
    }
  };

  const live = current.data;
  const liveIsHttps = live?.image_url?.startsWith("https://");
  const portraitHint = draft && draft.height < draft.width;

  return (
    <Page
      title={`${kind.name}: template`}
      subtitle={`${kind.who} This artwork appears behind every ${kind.single} in the app; publishing sends it to all of them. The app adds the photo, name, MI number and QR code on top.`}
    >
      <div className="grid-2">
        <Card title="Live in the app">
          <Loading state={current}>
            {live ? (
              <div className="pass-preview-wrap">
                <PassPreview artwork={live.image_url} sample={false} kind={kind} />
                <div className="stack">
                  <span className="muted small">Version <code>{live.version?.slice(0, 8)}</code></span>
                  <a href={live.image_url} target="_blank" rel="noreferrer">Open full image</a>
                  {!liveIsHttps && (
                    <div className="notice">This artwork is stored locally (development). The app shows only HTTPS artwork, so set up Cloudinary on the app backend before the festival.</div>
                  )}
                  <span className="muted small">Attendees see a new design the next time they open or refresh their pass. App Review's sample passes use it too.</span>
                </div>
              </div>
            ) : (
              <div className="notice notice-info">No {kind.single} template published yet. The app shows its built-in pass design.</div>
            )}
          </Loading>
        </Card>

        <Card title="New design">
          <div
            className={`dropzone ${drag ? "drag" : ""}`}
            onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => { e.preventDefault(); setDrag(false); choose(e.dataTransfer.files?.[0]); }}
          >
            <strong>Drop artwork here</strong>
            <span className="muted small">PNG, JPEG or WebP · up to 5 MB · at least 400 × 200 px. About 900 × 1400 px portrait works best, with branding near the top.</span>
            <div><button className="btn" onClick={() => input.current?.click()}>Choose file</button></div>
            <input ref={input} type="file" accept={TYPES.join(",")} hidden onChange={(e) => { choose(e.target.files?.[0]); e.target.value = ""; }} />
          </div>
          {problem && <div className="notice notice-error">{problem}</div>}
          {draft && (
            <div className="pass-preview-wrap">
              <PassPreview artwork={draft.url} kind={kind} />
              <div className="stack">
                <span><strong>{draft.file.name}</strong></span>
                <span className="muted small">{draft.width} × {draft.height} px · {(draft.file.size / 1024).toFixed(0)} KB</span>
                {portraitHint && <div className="notice">Landscape artwork gets cropped on the portrait pass. A portrait image works better.</div>}
                <span className="muted small">Keep names, photos and QR codes out of the artwork. The app adds the attendee's own on top.</span>
                <div className="row">
                  <button className="btn btn-primary" disabled={busy} onClick={publish}>{busy ? "Publishing…" : "Publish to app"}</button>
                  <button className="btn" disabled={busy} onClick={() => setDraft(null)}>Discard</button>
                </div>
              </div>
            </div>
          )}
        </Card>
      </div>
    </Page>
  );
}
