// npm run demo:export -- <missionId>   (from web/, with the dev server running on 127.0.0.1:3000)
// Reads one mission's replay bundle from the local dev API, rebuilds it from the allow-list, runs the guards and
// only then writes lib/demo/demoBundle.ts. On any problem it prints the reasons, writes nothing and exits 1.
// Prints no environment value except whether DEMO_MODE is on or off.
import { readFileSync, writeFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { DEMO_EXPORT } from "../lib/contracts/demo.ts";
import { replayApiPath } from "../lib/contracts/replay.ts";
import { demoExportProblems, rebuildDemoBundle } from "../lib/demo/exportDemo.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function refuse(lines: string[]): never {
  for (const l of lines) console.error(l);
  console.error("Nothing was written.");
  process.exit(1);
}

// DEMO_MODE from the shell, else only that key from the repo-root .env (the other keys are never kept).
function demoModeValue(): string | undefined {
  if (process.env.DEMO_MODE !== undefined) return process.env.DEMO_MODE;
  try {
    return parseEnv(readFileSync(new URL(DEMO_EXPORT.envFile, new URL("../", import.meta.url)), "utf8")).DEMO_MODE;
  } catch {
    return undefined; // no .env file: DEMO_MODE counts as on, as in Python
  }
}

async function main(): Promise<void> {
  const id = process.argv[2];
  if (!id || !UUID.test(id)) refuse(["Usage: npm run demo:export -- <missionId>  (a uuid)"]);

  let res: Response;
  try {
    res = await fetch(DEMO_EXPORT.devServer + replayApiPath(id));
  } catch {
    refuse([`Refused: nothing answers at ${DEMO_EXPORT.devServer}. Start the dev server with npm run dev.`]);
  }
  if (res.status !== 200) refuse([`Refused: the replay API answered ${res.status}.`]);

  const bundle = rebuildDemoBundle(await res.json());
  const mode = demoModeValue();
  const problems = demoExportProblems(bundle, mode);
  if (problems.length > 0) refuse(problems);

  const header =
    "// Written by scripts/export-demo.ts; do not edit. A recorded demo mission (made-up data, $0), rebuilt key by key\n" +
    "// from the allow-list in lib/contracts/demo.ts. Typed so the type checker rejects an extra key or a wrong value.\n" +
    'import type { ReplayBundle } from "../contracts/replay.ts";\n\n';
  const file = new URL(`../${DEMO_EXPORT.bundleFile}`, import.meta.url);
  writeFileSync(file, `${header}export const ${DEMO_EXPORT.bundleExport}: ReplayBundle = ${JSON.stringify(bundle, null, 2)};\n`);

  const leads = bundle.pins.length;
  console.log(
    `Wrote ${DEMO_EXPORT.bundleFile}: ${bundle.events.length} events, ${leads} pins, DEMO_MODE ${mode === undefined ? "unset (on)" : "on"}.`,
  );
}

main();
