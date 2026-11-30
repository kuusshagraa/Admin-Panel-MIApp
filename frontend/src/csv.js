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

// Turns CSV text with a header row into registration objects the app backend
// accepts: mi_no, full_name, email, day, optional college.
export function registrationsFromCsv(text) {
  const rows = parseCsv(text.replace(/^﻿/, ""));
  if (rows.length < 2) throw new Error("Add a header row and at least one student.");
  const header = rows[0].map((h) => h.trim().toLowerCase().replace(/[\s-]+/g, "_"));
  const col = (...names) => header.findIndex((h) => names.includes(h));
  const idx = {
    mi_no: col("mi_no", "mi_number", "mi"),
    full_name: col("full_name", "name"),
    email: col("email", "email_address"),
    day: col("day", "festival_day"),
    college: col("college", "institute"),
  };
  const missing = ["mi_no", "full_name", "email", "day"].filter((k) => idx[k] < 0);
  if (missing.length) throw new Error(`Missing column(s): ${missing.join(", ")}.`);
  return rows.slice(1).map((r, n) => {
    const get = (k) => (idx[k] >= 0 ? (r[idx[k]] || "").trim() : "");
    const student = { mi_no: get("mi_no"), full_name: get("full_name"), email: get("email"), day: get("day") };
    if (get("college")) student.college = get("college");
    if (!student.mi_no || !student.full_name || !student.email || !student.day) {
      throw new Error(`Row ${n + 2} is missing a required value.`);
    }
    return student;
  });
}
