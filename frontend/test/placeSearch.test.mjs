import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createPlaceSearch } from "../src/placeSearch.mjs";

const places = JSON.parse(readFileSync(new URL("../src/data/campus-places.json", import.meta.url), "utf8"));
const search = createPlaceSearch(places);

test("exact names lead broader matches", () => {
  assert.equal(search("gymkhana")[0].name, "Gymkhana");
  assert.equal(search("convocation hall")[0].name, "Convocation Hall");
});
test("prefixes, abbreviations and reordered words find places", () => {
  assert.equal(search("convo")[0].name, "Convocation Hall");
  assert.equal(search("hall convocation")[0].name, "Convocation Hall");
  assert.equal(search("VMCC")[0].short, "VMCC");
  assert.equal(search("student activity centre")[0].name, "SAC");
});
test("hostel shorthand and punctuation use exact hostel numbers", () => {
  assert.equal(search("H21")[0].name, "Hostel 21");
  assert.equal(search("Hostel-21")[0].name, "Hostel 21");
  assert.equal(search("Hostel no 10")[0].name, "Hostel No 10");
  assert.ok(search("H1").every((place) => !/^Hostel 1[1-9]/.test(place.name)));
  assert.deepEqual(search("hostel 999"), []);
});
test("small spelling mistakes and transpositions are tolerated", () => {
  assert.equal(search("gymkhnaa")[0].name, "Gymkhana");
  assert.equal(search("hostle 21")[0].name, "Hostel 21");
  assert.equal(search("convocaton")[0].name, "Convocation Hall");
});
test("accents and case do not hide matching places", () => {
  assert.equal(search("CIVIL CAFE")[0].name, "Civil Café");
});
test("empty and unrelated queries do not dump the entire catalogue", () => {
  assert.deepEqual(search("   "), []);
  assert.deepEqual(search("zzzxqnonexistent"), []);
  assert.ok(search("hostel").length <= 8);
});
test("every marked place is discoverable without changing its coordinates", () => {
  for (const place of places) {
    const match = search(place.name).find((candidate) => candidate.id === place.id);
    assert.ok(match, `${place.name} must be discoverable`);
    assert.equal(match.lat, place.lat);
    assert.equal(match.lng, place.lng);
  }
});
