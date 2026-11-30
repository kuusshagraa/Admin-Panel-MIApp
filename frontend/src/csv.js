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
// accepts. Day passes need a day column; accommodation passes don't (they
// cover every day) but may carry a booking ID and hostel.
export function registrationsFromCsv(text, passType = "day") {
  const rows = parseCsv(text.replace(/^﻿/, ""));
  if (rows.length < 2) throw new Error("Add a header row and at least one person.");
  const header = rows[0].map((h) => h.trim().toLowerCase().replace(/[\s-]+/g, "_"));
  const col = (...names) => header.findIndex((h) => names.includes(h));
  const idx = {
    mi_no: col("mi_no", "mi_number", "mi"),
    full_name: col("full_name", "name"),
    email: col("email", "email_address"),
    day: col("day", "festival_day"),
    college: col("college", "institute"),
    booking_id: col("booking_id", "booking_ref", "booking", "booking_reference"),
    hostel: col("hostel", "accommodation", "room"),
  };
  const required = passType === "accommodation" ? ["mi_no", "full_name", "email"] : ["mi_no", "full_name", "email", "day"];
  const missing = required.filter((k) => idx[k] < 0);
  if (missing.length) throw new Error(`Missing column(s): ${missing.join(", ")}.`);
  const optional = passType === "accommodation" ? ["college", "booking_id", "hostel"] : ["college"];
  return rows.slice(1).map((r, n) => {
    const get = (k) => (idx[k] >= 0 ? (r[idx[k]] || "").trim() : "");
    const person = Object.fromEntries(required.map((k) => [k, get(k)]));
    for (const k of optional) if (get(k)) person[k] = get(k);
    const empty = required.filter((k) => !person[k]);
    if (empty.length) throw new Error(`Row ${n + 2} is missing ${empty.join(", ")}.`);
    return person;
  });
}
