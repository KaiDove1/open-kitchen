import test from "node:test";
import assert from "node:assert/strict";
import { CAFE_ROBOT_ANTENNAS, CAFE_ROBOT_GEAR, CAFE_ROBOT_HEADS, CAFE_ROBOT_LOOKS } from "../../lib/contracts/cafeLook.ts";
import { CAFE_CLOCK, cafeClockHands, cafeClockText, easternClock } from "../../lib/contracts/cafe.ts";
import { SEGMENT_COUNT, litSegments } from "../../lib/cafe/clockDigits.ts";
import { cafeRoleColor } from "../../lib/theme.ts";
import { LINE_STYLE } from "../../lib/cafe/lineStyle.ts";
import { FLOOR, WALL_CLOCK } from "../../lib/cafe/layout.ts";

const ROLES = ["manager", "scout_1", "scout_2", "scout_3", "menu", "analyst", "pricer", "forecaster", "drafter", "checker"] as const;

function rgb(hex: string): [number, number, number] {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
}

function hue(hex: string): number {
  const [r, g, b] = rgb(hex);
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  if (d === 0) return 0;
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}

const hueGap = (a: number, b: number) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));

function lab(hex: string): [number, number, number] {
  const lin = rgb(hex).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  const [r, g, b] = lin;
  const x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047;
  const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
  const f = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}

const deltaE = (a: string, b: string) => Math.hypot(...lab(a).map((v, i) => v - lab(b)[i]));

test("robot looks: ten roles, every value from its list, no two roles share all three parts", () => {
  assert.deepEqual(Object.keys(CAFE_ROBOT_LOOKS).sort(), [...ROLES].sort());
  const seen = new Set<string>();
  for (const role of ROLES) {
    const look = CAFE_ROBOT_LOOKS[role];
    assert.ok(CAFE_ROBOT_HEADS.includes(look.head), role);
    assert.ok(CAFE_ROBOT_ANTENNAS.includes(look.antenna), role);
    assert.ok(CAFE_ROBOT_GEAR.includes(look.gear), role);
    const key = `${look.head}|${look.antenna}|${look.gear}`;
    assert.ok(!seen.has(key), `${role} repeats ${key}`);
    seen.add(key);
  }
});

test("robot looks: the three scouts share gear and differ in head, antenna and colour", () => {
  const scouts = (["scout_1", "scout_2", "scout_3"] as const).map((r) => CAFE_ROBOT_LOOKS[r]);
  assert.equal(new Set(scouts.map((s) => s.gear)).size, 1);
  assert.equal(new Set(scouts.map((s) => s.head)).size, 3);
  assert.equal(new Set(scouts.map((s) => s.antenna)).size, 3);
  assert.equal(new Set(["scout_1", "scout_2", "scout_3"].map((r) => cafeRoleColor[r as keyof typeof cafeRoleColor])).size, 3);
});

test("role colours: ten distinct hex colours", () => {
  const colours = ROLES.map((r) => cafeRoleColor[r].toLowerCase());
  assert.equal(colours.length, 10);
  assert.equal(new Set(colours).size, 10);
  for (const c of colours) assert.match(c, /^#[0-9a-f]{6}$/);
});

test("role colours: every hue is at least 60 degrees from both accents", () => {
  for (const role of ROLES) {
    const h = hue(cafeRoleColor[role]);
    assert.ok(hueGap(h, hue(LINE_STYLE.accent)) >= 60, `${role} vs accent`);
    assert.ok(hueGap(h, hue(LINE_STYLE.night.accent)) >= 60, `${role} vs night accent`);
  }
});

test("role colours: every pair differs by Delta-E 76 of at least 15", () => {
  for (let i = 0; i < ROLES.length; i++) {
    for (let j = i + 1; j < ROLES.length; j++) {
      const d = deltaE(cafeRoleColor[ROLES[i]], cafeRoleColor[ROLES[j]]);
      assert.ok(d >= 15, `${ROLES[i]} and ${ROLES[j]}: ${d.toFixed(1)}`);
    }
  }
});

const deg = (rad: number) => (rad * 180) / Math.PI;

const easternSummer = (hour: number, minute = 0, second = 0) => new Date(Date.UTC(2026, 5, 1, hour + 4, minute, second));
const easternWinter = (hour: number, minute = 0, second = 0) => new Date(Date.UTC(2026, 11, 1, hour + 5, minute, second));

test("clock: 15:30:45 Eastern gives hour 105.375, minute 184.5 and second 270 degrees", () => {
  const h = cafeClockHands(easternSummer(15, 30, 45));
  assert.ok(Math.abs(deg(h.hour) - 105.375) < 1e-9);
  assert.ok(Math.abs(deg(h.minute) - 184.5) < 1e-9);
  assert.ok(Math.abs(deg(h.second!) - 270) < 1e-9);
});

test("clock: noon and midnight Eastern put every hand at 0", () => {
  for (const hour of [12, 0]) {
    const h = cafeClockHands(easternSummer(hour));
    assert.deepEqual([h.hour, h.minute, h.second], [0, 0, 0]);
  }
});

test("clock: reduced motion drops the second hand and holds the hands for a whole minute", () => {
  const first = cafeClockHands(easternSummer(10, 10, 0), true);
  assert.equal(first.second, null);
  for (let s = 0; s < 60; s++) assert.deepEqual(cafeClockHands(easternSummer(10, 10, s), true), first);
});

test("clock: the text is HH:MM, 24 hours, zero padded, in Eastern Time", () => {
  assert.equal(cafeClockText(easternSummer(9, 5, 59)), "09:05");
  assert.equal(cafeClockText(easternSummer(0, 0, 0)), "00:00");
  assert.equal(cafeClockText(easternSummer(23, 59, 0)), "23:59");
  assert.equal(cafeClockText(easternWinter(7, 45, 0)), "07:45");
});

test("clock: easternClock names EDT in summer and EST in winter, whatever the viewer's zone", () => {
  assert.deepEqual(easternClock(easternSummer(10, 10, 30)), { hours: 10, minutes: 10, seconds: 30, zone: "EDT" });
  assert.deepEqual(easternClock(easternWinter(10, 10, 30)), { hours: 10, minutes: 10, seconds: 30, zone: "EST" });
});

test("clock: easternClock switches zone and hour exactly at the spring and autumn changes", () => {
  const at = (iso: string) => easternClock(new Date(iso));
  assert.deepEqual(at("2026-03-08T06:59:59Z"), { hours: 1, minutes: 59, seconds: 59, zone: "EST" });
  assert.deepEqual(at("2026-03-08T07:00:00Z"), { hours: 3, minutes: 0, seconds: 0, zone: "EDT" });
  assert.deepEqual(at("2026-11-01T05:59:59Z"), { hours: 1, minutes: 59, seconds: 59, zone: "EDT" });
  assert.deepEqual(at("2026-11-01T06:00:00Z"), { hours: 1, minutes: 0, seconds: 0, zone: "EST" });
});

test("clock: the digits light the right segments", () => {
  const lit = (text: string) => litSegments(text).map((on) => (on ? 1 : 0)).join("");
  assert.equal(litSegments("12:34").length, SEGMENT_COUNT);
  assert.equal(lit("88:88"), "1".repeat(SEGMENT_COUNT));
  assert.equal(lit("10:10").slice(0, 14), "01100001111110");
});

test("clock: the timings and the wall clock size follow the plan", () => {
  assert.equal(CAFE_CLOCK.tickMs, 1000);
  assert.equal(CAFE_CLOCK.testAttr, "data-clock");
  assert.ok(WALL_CLOCK.size >= 0.4 && WALL_CLOCK.size <= 0.8);
  assert.equal(CAFE_CLOCK.zoneAttr, "data-clock-zone");
  assert.equal(CAFE_CLOCK.timeZone, "America/New_York");
  assert.ok(WALL_CLOCK.y + WALL_CLOCK.size / 2 <= 2.58);
  assert.ok(WALL_CLOCK.panel.y - WALL_CLOCK.panel.height / 2 > 0.9);
  assert.ok(Math.abs(WALL_CLOCK.z) + WALL_CLOCK.panel.width / 2 < FLOOR.depth / 2);
});
