import { readFile, mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

// Keep an admin-owned copy so production builds do not require the mobile repo.
const source = new URL("../../../app-frontend/assets/campus_map/places.json", import.meta.url);
const target = new URL("../src/data/campus-places.json", import.meta.url);
const places = JSON.parse(await readFile(source, "utf8"));
if (!Array.isArray(places) || places.length === 0) throw new Error("The campus place catalogue is empty.");
const ids = new Set();
for (const place of places) {
  if (!place.id || ids.has(place.id) || !place.name?.trim()
      || !Number.isFinite(place.lat) || Math.abs(place.lat) > 90
      || !Number.isFinite(place.lng) || Math.abs(place.lng) > 180) {
    throw new Error(`Invalid campus place: ${place.id ?? "missing ID"}`);
  }
  ids.add(place.id);
}
await mkdir(new URL("../src/data/", import.meta.url), { recursive: true });
await writeFile(target, `${JSON.stringify(places, null, 2)}\n`);
console.log(`Synced ${places.length} map places to ${fileURLToPath(target)}`);
