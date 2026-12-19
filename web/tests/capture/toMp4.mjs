import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const root = join(process.cwd(), "demo-capture");
const rawDir = join(root, ".raw");

function newestWebm(dir) {
  const found = [];
  const walk = (current) => {
    for (const name of readdirSync(current)) {
      const full = join(current, name);
      if (statSync(full).isDirectory()) walk(full);
      else if (name.endsWith(".webm")) found.push({ full, time: statSync(full).mtimeMs });
    }
  };
  if (existsSync(dir)) walk(dir);
  found.sort((a, b) => b.time - a.time);
  return found[0]?.full;
}

function localDate() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function freePath(base) {
  let candidate = join(root, `${base}.mp4`);
  for (let n = 2; existsSync(candidate); n += 1) candidate = join(root, `${base}-${n}.mp4`);
  return candidate;
}

const source = newestWebm(rawDir);
if (!source) {
  console.error("No recorded webm found in demo-capture/.raw");
  process.exit(1);
}

const marker = join(rawDir, "start.json");
const { startMs, clipSeconds } = existsSync(marker) ? JSON.parse(readFileSync(marker, "utf8")) : { startMs: 0, clipSeconds: 15 };

mkdirSync(root, { recursive: true });
const target = freePath(localDate());

const args = [
  "-hide_banner", "-loglevel", "error", "-n",
  "-ss", (startMs / 1000).toFixed(2),
  "-i", source,
  "-t", String(clipSeconds),
  "-c:v", "libx264", "-pix_fmt", "yuv420p", "-r", "30",
  "-movflags", "+faststart",
  "-an",
  target,
];

const result = spawnSync("ffmpeg", args, { stdio: ["ignore", "inherit", "inherit"] });
if (result.status !== 0) {
  console.error("ffmpeg failed");
  process.exit(result.status ?? 1);
}

console.log(target);
