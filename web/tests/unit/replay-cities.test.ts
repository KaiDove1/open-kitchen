import test from "node:test";
import assert from "node:assert/strict";
import { CITY_TABLE, normaliseCity, placePin, REGION_CENTRES } from "../../lib/replay/cities.ts";
import { MAP, outlinePath } from "../../lib/replay/map.ts";

const p = (city: string | null, region: "cville" | "richmond" | "dc_nova" | null) => placePin({ findingId: "f", title: "Test: t", city, region });

test("normaliseCity", () => {
  assert.equal(normaliseCity("Washington, D.C."), "washington");
  assert.equal(normaliseCity("Arlington, VA"), "arlington");
  assert.equal(normaliseCity("  Charlottesville ,  Virginia"), "charlottesville");
  assert.equal(normaliseCity("Alexandria VA"), "alexandria");
  assert.equal(normaliseCity("Richmond, VA, USA"), "richmond");
  assert.equal(normaliseCity("Montréal"), "montreal");
  assert.equal(normaliseCity("St. Paul"), "st paul");
  assert.equal(normaliseCity("RICHMOND"), "richmond");
  assert.equal(normaliseCity(""), "");
});

test("placePin: Washington variants -> Washington, DC", () => {
  for (const c of ["Washington", "Washington, DC", "Washington, D.C.", "washington dc", "District of Columbia", "DC", "D.C."]) {
    const r = p(c, null);
    assert.equal(r.placement, "city", c);
    assert.equal(r.cityLabel, "Washington, DC", c);
  }
});

test("placePin: city beats region; unknown city + region approximates at the region centre", () => {
  const known = p("Richmond", "dc_nova");
  assert.equal(known.placement, "city");
  assert.equal(known.cityLabel, "Richmond");
  const unk = p("Testville", "richmond");
  assert.equal(unk.placement, "approximate");
  const c = REGION_CENTRES.richmond;
  const proj = MAP.project(c.lon, c.lat);
  assert.equal(unk.x, proj.x);
  assert.equal(unk.y, proj.y);
  assert.equal(p(null, "cville").placement, "approximate");
  assert.equal(p("", "cville").placement, "approximate");
});

test("placePin: no city and no region (or unknown city, no region) is off_map", () => {
  for (const r of [p(null, null), p("Testville", null)]) {
    assert.equal(r.placement, "off_map");
    assert.equal(r.x, null);
    assert.equal(r.y, null);
    assert.equal(r.cityLabel, null);
  }
});

test("placePin: keeps id and title; a bogus region string is off_map", () => {
  const r = placePin({ findingId: "abc", title: "Test: <b>x</b>", city: null, region: "nowhere" as never });
  assert.equal(r.findingId, "abc");
  assert.equal(r.title, "Test: <b>x</b>");
  assert.equal(r.placement, "off_map");
});

test("every city in the table projects inside the map", () => {
  assert.ok(CITY_TABLE.size > 10);
  for (const [key, c] of CITY_TABLE) {
    const { x, y } = MAP.project(c.lon, c.lat);
    assert.ok(x >= 0 && x <= MAP.width, `${key} x=${x}`);
    assert.ok(y >= 0 && y <= MAP.height, `${key} y=${y}`);
    assert.equal(p(c.name, null).placement, "city", c.name);
  }
});

test("geography: Charlottesville is west of Richmond, Arlington north of Richmond", () => {
  const cv = p("Charlottesville", null);
  const rv = p("Richmond", null);
  const ar = p("Arlington", null);
  assert.ok(cv.x! < rv.x!);
  assert.ok(ar.y! < rv.y!); // y grows downwards
});

test("MAP corners and outlinePath", () => {
  assert.equal(MAP.width, 800);
  assert.equal(MAP.height, 348);
  const tl = MAP.project(-83.7, 39.5);
  assert.ok(Math.abs(tl.x) < 1e-9 && Math.abs(tl.y) < 1e-9);
  const br = MAP.project(-75.0, 36.5);
  assert.ok(Math.abs(br.x - MAP.width) < 1e-9);
  assert.ok(Math.abs(br.y - MAP.height) < 1e-9);
  for (const which of ["all", "virginia", "dc"] as const) {
    const d = outlinePath(which);
    assert.ok(d.startsWith("M"), which);
    assert.ok(d.endsWith("Z"), which);
    assert.ok(!d.includes("NaN"), which);
  }
  assert.ok(outlinePath("all").length > outlinePath("dc").length);
});
