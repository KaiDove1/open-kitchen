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
const { startMs, clipSeconds, crop } = existsSync(marker) ? JSON.parse(readFileSync(marker, "utf8")) : { startMs: 0, clipSeconds: 15, crop: null };
const plainFilter = "scale=1280:-2:flags=lanczos";

function sourceSize(file) {
  const probe = spawnSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0:s=x", file], { encoding: "utf8" });
  const [width, height] = (probe.stdout ?? "").trim().split("x").map(Number);
  return probe.status === 0 && width > 0 && height > 0 ? { width, height } : null;
}

function cropIsUsable(box, size) {
  if (!box || !size) return false;
  const { x, y, w, h } = box;
  if (![x, y, w, h].every(Number.isInteger)) return false;
  if (x < 0 || y < 0 || w < 2 || h < 2) return false;
  if (x % 2 || y % 2 || w % 2 || h % 2) return false;
  return x + w <= size.width && y + h <= size.height;
}

const filter = cropIsUsable(crop, sourceSize(source)) ? `crop=${crop.w}:${crop.h}:${crop.x}:${crop.y},${plainFilter}` : plainFilter;

mkdirSync(root, { recursive: true });
const target = freePath(localDate());

const args = [
  "-hide_banner", "-loglevel", "error", "-n",
  "-ss", (startMs / 1000).toFixed(2),
  "-i", source,
  "-t", String(clipSeconds),
  "-vf", filter,
  "-c:v", "libx264", "-crf", "20", "-pix_fmt", "yuv420p", "-r", "30",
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
