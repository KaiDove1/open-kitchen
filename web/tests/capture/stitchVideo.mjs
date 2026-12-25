import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = join(process.cwd(), "demo-capture");
const shotDir = join(root, ".raw", "video-shots");
const work = join(root, ".raw", "stitch");
const REPO = "github.com/KaiDove1/open-kitchen";
const FONT = "C\\:/Windows/Fonts/segoeui.ttf";
const BOLD = "C\\:/Windows/Fonts/segoeuib.ttf";
const BG = "0x14161a";
const ACCENT = "0x8fd18a";

const shot = (name) => {
  const file = join(shotDir, `${name}.json`);
  if (!existsSync(file)) throw new Error(`missing shot ${name}: run the video capture first`);
  return JSON.parse(readFileSync(file, "utf8"));
};

let textCount = 0;
function textFile(text) {
  textCount += 1;
  const name = `t${textCount}.txt`;
  writeFileSync(join(work, name), text, "utf8");
  return name;
}

function drawText(text, { size, y, x = "(w-text_w)/2", color = "white", bold = false, box = false }) {
  const parts = [
    `fontfile='${bold ? BOLD : FONT}'`,
    `textfile='${textFile(text)}'`,
    `fontsize=${size}`,
    `fontcolor=${color}`,
    `x=${x}`,
    `y=${y}`,
  ];
  if (box) parts.push("box=1", "boxcolor=black@0.62", "boxborderw=14");
  return `drawtext=${parts.join(":")}`;
}

function run(args) {
  const result = spawnSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args], { cwd: work, stdio: ["ignore", "inherit", "inherit"] });
  if (result.status !== 0) throw new Error(`ffmpeg failed: ${args.join(" ")}`);
}

const encode = ["-c:v", "libx264", "-crf", "20", "-preset", "medium", "-pix_fmt", "yuv420p", "-r", "30", "-an"];
const fade = (seconds) => `fade=t=in:st=0:d=0.3,fade=t=out:st=${(seconds - 0.3).toFixed(2)}:d=0.3`;

function card(out, seconds, size, lines) {
  const filters = lines.map((line) => drawText(line.text, line));
  run(["-f", "lavfi", "-i", `color=c=${BG}:s=${size}:r=30:d=${seconds}`, "-vf", [...filters, fade(seconds)].join(","), ...encode, out]);
  return out;
}

function footage(out, name, seconds, layout) {
  const s = shot(name);
  const length = Math.min(seconds ?? s.seconds, s.seconds);
  const cropped = s.crop ? `crop=${s.crop.w}:${s.crop.h}:${s.crop.x}:${s.crop.y},` : "";
  const filter = `[0:v]${cropped}${layout(Boolean(s.crop))},${fade(length)},setsar=1[v]`;
  run(["-ss", (s.startMs / 1000).toFixed(2), "-i", s.videoPath, "-t", length.toFixed(2), "-filter_complex", filter, "-map", "[v]", ...encode, out]);
  return out;
}

function concat(parts, target) {
  writeFileSync(join(work, "list.txt"), parts.map((p) => `file '${p}'`).join("\n"), "utf8");
  run(["-f", "concat", "-safe", "0", "-i", "list.txt", "-c", "copy", "-movflags", "+faststart", target]);
  console.log(target);
}

const wide = (caption) => (cropped) =>
  cropped
    ? `scale=-2:600:flags=lanczos,pad=1280:720:(ow-iw)/2:18:color=${BG},${drawText(caption, { size: 28, y: 650 })}`
    : `scale=1280:720:flags=lanczos,${drawText(caption, { size: 28, y: "h-70", box: true })}`;

const chapter = (out, number, title) =>
  card(out, 2.5, "1280x720", [
    { text: number, size: 40, y: "(h/2)-80", color: ACCENT, bold: true },
    { text: title, size: 52, y: "(h/2)-10", bold: true },
  ]);

function makeWide() {
  const parts = [
    card("c00.mp4", 3.5, "1280x720", [
      { text: "Open Kitchen", size: 84, y: "(h/2)-120", bold: true },
      { text: "AI agents that find pop-up events, price the menu and draft the application", size: 32, y: "(h/2)+10" },
      { text: "for a small matcha business", size: 32, y: "(h/2)+55" },
      { text: "A replay of one recorded mission. Made-up demo data.", size: 24, y: "(h/2)+130", color: ACCENT },
    ]),
    footage("s01.mp4", "hook", 6.5, wide("Every robot is an agent. Every move is drawn from one event log.")),
    chapter("c01.mp4", "1", "The mission request"),
    footage("s02.mp4", "request", 8, wide("The owner asks for spring events in Virginia. The manager sends 3 scouts.")),
    chapter("c02.mp4", "2", "Robots walk to the tool buildings and plug in"),
    footage("s03.mp4", "walk-line-day", 9, wide("Scouts walk out to the Web building to search. Line art, day.")),
    footage("s04.mp4", "plug-pixel-night", 9.5, wide("Each agent plugs into the building of the tool it calls. Pixel art, night.")),
    chapter("c03.mp4", "3", "The ops feed"),
    footage("s05.mp4", "feed", 7, wide("The same log as a plain list: tool calls, findings, handoffs. Pins are city level.")),
    chapter("c04.mp4", "4", "The checker and the approval gate"),
    footage("s06.mp4", "checker", 11.3, wide("A separate checker reads the draft. Only the owner approves, and that sends nothing.")),
    footage("s07.mp4", "phone", 7.5, wide("The manager walks to the phone booth to text the owner. In the demo, no text is sent.")),
    chapter("c05.mp4", "5", "The replay"),
    footage("s08.mp4", "replay", 12.1, wide("Scrub to any second. Line or pixel, day or night. No model is called.")),
    card("c06.mp4", 5.5, "1280x720", [
      { text: "Open Kitchen", size: 84, y: "(h/2)-120", bold: true },
      { text: REPO, size: 44, y: "(h/2)+5", color: ACCENT, bold: true },
      { text: "Made-up demo data. Replayed from the event log; nothing is spent.", size: 26, y: "(h/2)+90" },
    ]),
  ];
  concat(parts, join(root, "open-kitchen-90s.mp4"));
}

const tall = (top, bottom) => () =>
  `scale=1040:-2:flags=lanczos,pad=1080:1920:20:(oh-ih)/2:color=${BG},${drawText(top, { size: 64, y: 420, bold: true })},${drawText(bottom, { size: 42, y: 1420, color: ACCENT })}`;

function makeVertical() {
  const parts = [
    card("v00.mp4", 2.5, "1080x1920", [
      { text: "Open Kitchen", size: 110, y: "(h/2)-170", bold: true },
      { text: "AI agents that find pop-up events", size: 50, y: "(h/2)-10" },
      { text: "for a small matcha business", size: 50, y: "(h/2)+60" },
      { text: "Made-up demo data", size: 40, y: "(h/2)+170", color: ACCENT },
    ]),
    footage("v01.mp4", "walk-line-day", 5, tall("Robots walk to the tools", "Line art, day")),
    footage("v02.mp4", "plug-pixel-night", 5, tall("...and plug in", "Pixel art, night")),
    card("v03.mp4", 2.5, "1080x1920", [
      { text: "Every move is one row", size: 64, y: "(h/2)-200", bold: true },
      { text: "in an append-only event log", size: 64, y: "(h/2)-110", bold: true },
      { text: REPO, size: 52, y: "(h/2)+40", color: ACCENT, bold: true },
    ]),
  ];
  concat(parts, join(root, "open-kitchen-15s-vertical.mp4"));
}

rmSync(work, { recursive: true, force: true });
mkdirSync(work, { recursive: true });
makeWide();
makeVertical();
