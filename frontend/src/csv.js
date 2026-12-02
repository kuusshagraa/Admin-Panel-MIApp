// Minimal RFC 4180 CSV parser: quoted fields, escaped quotes, CRLF.
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.some((v) => v.trim() !== "")) rows.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.some((v) => v.trim() !== "")) rows.push(row);
  return rows;
}

// Turns the pass-upload CSV into rows for the backend. Header names are
// forgiving ("MI number", "mi_no", "Photo", "photo_url" …). Every row keeps its
// CSV line number so problems can be reported against the sheet itself.
// Empty or wrong values are left for the backend to report row by row.
export function passesFromCsv(text, passType = "day") {
  const rows = parseCsv(text.replace(/^﻿/, ""));
  if (rows.length < 2) throw new Error("Add a header row and at least one person.");
  const header = rows[0].map((h) => h.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, ""));
  const col = (...names) => header.findIndex((h) => names.includes(h));
  const idx = {
    mi_no: col("mi_no", "mi_number", "mi", "mino", "mi_id"),
    full_name: col("full_name", "name", "attendee", "attendee_name"),
    photo_url: col("photo_url", "photo", "photo_link", "image", "image_url", "picture", "pic", "cloudinary_url", "url"),
    day: col("day", "festival_day", "pass_day"),
    hostel: col("hostel", "accommodation", "room"),
  };
  const required = passType === "accommodation" ? ["mi_no", "full_name", "photo_url"] : ["mi_no", "full_name", "photo_url", "day"];
  const missing = required.filter((k) => idx[k] < 0);
  if (missing.length) {
    const names = { mi_no: "MI number", full_name: "name", photo_url: "photo link", day: "day" };
    throw new Error(`Missing column(s): ${missing.map((k) => names[k]).join(", ")}. Found: ${rows[0].join(", ")}.`);
  }
  const fields = passType === "accommodation" ? [...required, "hostel"] : required;
  return rows.slice(1).map((r, n) => ({
    line: n + 2,
    data: Object.fromEntries(fields.filter((k) => idx[k] >= 0).map((k) => [k, (r[idx[k]] || "").trim()])),
  }));
}
