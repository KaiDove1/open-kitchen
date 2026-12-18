// City table and pin placement (step 11, D-040). Pins are CITY LEVEL: coordinates are rounded to 2 decimals (about a
// kilometre) on purpose, because scouts never record coordinates. A city that is not in the table sits at its
// region's centre as a hollow "approximate" pin; no city and no region means "off_map".
import type { PlacedPin, ReplayPin } from "../contracts/replay.ts";
import { SCOUT_REGIONS } from "../contracts/ops.ts";
import type { ScoutRegion } from "../contracts/ops.ts";
import { MAP } from "./map.ts";

// Lowercase, accents and dots removed, spaces collapsed, trailing ", va" / ", virginia" / ", usa" / ", dc" dropped
// (also without the comma: "Arlington VA"). "Washington, D.C." becomes "washington", which the aliases know.
export function normaliseCity(raw: string): string {
  let s = raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\./g, "")
    .replace(/\s+/g, " ")
    .replace(/\s*,\s*/g, ", ")
    .trim();
  for (;;) {
    const next = s.replace(/(?:,\s*|\s+)(?:va|virginia|usa|dc)$/, "").trim();
    if (next === s || next === "") break;
    s = next;
  }
  return s;
}

type CityEntry = { name: string; lat: number; lon: number };

// [display name, lat, lon]
const CITIES: readonly (readonly [string, number, number])[] = [
  ["Charlottesville", 38.03, -78.48],
  ["Richmond", 37.54, -77.44],
  ["Washington, DC", 38.91, -77.04],
  ["Arlington", 38.88, -77.1],
  ["Alexandria", 38.8, -77.05],
  ["Fairfax", 38.85, -77.31],
  ["Harrisonburg", 38.45, -78.87],
  ["Crozet", 38.07, -78.7],
  ["Norfolk", 36.85, -76.29],
  ["Virginia Beach", 36.85, -75.98],
  ["Chesapeake", 36.77, -76.29],
  ["Newport News", 37.09, -76.47],
  ["Hampton", 37.03, -76.35],
  ["Roanoke", 37.27, -79.94],
  ["Lynchburg", 37.41, -79.14],
  ["Williamsburg", 37.27, -76.71],
  ["Fredericksburg", 38.3, -77.46],
  ["Staunton", 38.15, -79.07],
  ["Waynesboro", 38.07, -78.89],
  ["Lexington", 37.78, -79.44],
  ["Blacksburg", 37.23, -80.41],
  ["Winchester", 39.19, -78.16],
  ["Manassas", 38.75, -77.48],
  ["Leesburg", 39.12, -77.56],
  ["Herndon", 38.97, -77.39],
  ["Reston", 38.97, -77.36],
  ["Falls Church", 38.88, -77.17],
  ["Vienna", 38.9, -77.27],
  ["McLean", 38.93, -77.18],
  ["Petersburg", 37.23, -77.4],
  ["Danville", 36.59, -79.39],
  ["Culpeper", 38.47, -77.99],
  ["Orange", 38.25, -78.11],
  ["Warrenton", 38.71, -77.8],
  ["Front Royal", 38.92, -78.19],
  ["Ashland", 37.76, -77.48],
  ["Glen Allen", 37.67, -77.51],
  ["Midlothian", 37.5, -77.65],
  ["Abingdon", 36.71, -81.98],
  ["Bristol", 36.6, -82.19],
];

export const CITY_TABLE: ReadonlyMap<string, CityEntry> = new Map(
  CITIES.map(([name, lat, lon]) => [normaliseCity(name), { name, lat, lon }] as const),
);

// Other spellings, as normalised keys, pointing at a normalised table key ("Washington, DC" itself normalises to
// "washington", because the trailing ", dc" is dropped).
const ALIASES: Record<string, string> = {
  washington: "washington",
  "washington dc": "washington",
  "district of columbia": "washington",
  "d c": "washington",
  dc: "washington",
  "city of alexandria": "alexandria",
  "city of fairfax": "fairfax",
  "city of richmond": "richmond",
  "city of charlottesville": "charlottesville",
  "virginia beach city": "virginia beach",
};

function lookupCity(raw: string): CityEntry | undefined {
  const key = normaliseCity(raw);
  return CITY_TABLE.get(key) ?? CITY_TABLE.get(ALIASES[key] ?? "");
}

export const REGION_CENTRES: Record<ScoutRegion, { lat: number; lon: number }> = {
  cville: { lat: 38.03, lon: -78.48 },
  richmond: { lat: 37.54, lon: -77.44 },
  dc_nova: { lat: 38.88, lon: -77.17 },
};

export function placePin(pin: Pick<ReplayPin, "findingId" | "title" | "city" | "region">): PlacedPin {
  const base = { findingId: pin.findingId, title: pin.title };
  const known = pin.city === null ? undefined : lookupCity(pin.city);
  if (known) {
    const p = MAP.project(known.lon, known.lat);
    return { ...base, placement: "city", cityLabel: known.name, x: p.x, y: p.y };
  }
  if (pin.region !== null && Object.hasOwn(REGION_CENTRES, pin.region)) {
    const c = REGION_CENTRES[pin.region];
    const p = MAP.project(c.lon, c.lat);
    return { ...base, placement: "approximate", cityLabel: SCOUT_REGIONS[pin.region], x: p.x, y: p.y };
  }
  return { ...base, placement: "off_map", cityLabel: null, x: null, y: null };
}
