import { test, expect } from "@playwright/test";
import { spawnSync } from "node:child_process";
import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { DEMO_EXPORT, DEMO_EXPORT_REFUSALS } from "../lib/contracts/demo";
import { closeDb, seedDone } from "./helpers/seed";

// Step 13 (D-042): the export script's refusal path end to end, against the dev server's replay API (the same route
// the real export reads). The seeded mission is a "Test:" mission with a non-zero cost, so the script must refuse
// and must not touch lib/demo/demoBundle.ts. Needs the dev server and the database. Made-up data only.
test.afterAll(async () => {
  await closeDb();
});

const file = join(process.cwd(), DEMO_EXPORT.bundleFile);
const snapshot = () => ({ bytes: readFileSync(file), mtime: statSync(file).mtimeMs });

function runScript(arg: string | undefined, env: Record<string, string> = {}) {
  const args = ["--disable-warning=MODULE_TYPELESS_PACKAGE_JSON", "scripts/export-demo.ts", ...(arg === undefined ? [] : [arg])];
  const r = spawnSync(process.execPath, args, {
    cwd: process.cwd(),
    encoding: "utf8",
    env: { ...process.env, ...env },
    timeout: 30_000,
  });
  return { code: r.status, out: `${r.stdout}\n${r.stderr}` };
}

test("script refuses a non-demo-titled, non-free mission, exits 1 and leaves demoBundle.ts untouched", async () => {
  const id = await seedDone();
  const before = snapshot();
  const r = runScript(id, { DEMO_MODE: "true" });
  expect(r.code).toBe(1);
  expect(r.out).toContain(DEMO_EXPORT_REFUSALS.noPrefix);
  expect(r.out).toContain(DEMO_EXPORT_REFUSALS.notFree);
  expect(r.out).toContain("Nothing was written.");
  expect(r.out).not.toContain("Wrote ");
  const after = snapshot();
  expect(after.bytes.equals(before.bytes)).toBe(true);
  expect(after.mtime).toBe(before.mtime);
});

test("script refuses with DEMO_MODE=false as well, writing nothing", async () => {
  const id = await seedDone();
  const before = snapshot();
  const r = runScript(id, { DEMO_MODE: "false" });
  expect(r.code).toBe(1);
  expect(r.out).toContain(DEMO_EXPORT_REFUSALS.demoModeOff);
  expect(snapshot().bytes.equals(before.bytes)).toBe(true);
});

test("script refuses a missing id, a malformed id and an unknown mission, writing nothing", async () => {
  const before = snapshot();
  for (const arg of [undefined, "not-a-uuid", "00000000-0000-4000-8000-00000000beef"]) {
    const r = runScript(arg, { DEMO_MODE: "true" });
    expect(r.code, String(arg)).toBe(1);
    expect(r.out).toContain("Nothing was written.");
  }
  const after = snapshot();
  expect(after.bytes.equals(before.bytes)).toBe(true);
  expect(after.mtime).toBe(before.mtime);
});
