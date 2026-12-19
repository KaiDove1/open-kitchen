import { readFileSync, writeFileSync, existsSync, copyFileSync, mkdirSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";

const root = path.resolve(process.env.CLAUDE_PROJECT_DIR || process.cwd());
const draftsDir = path.join(root, "docs", "private", "x-posts");
const outDir = path.join(draftsDir, "preview");
const date = process.argv[2];

if (!/^\d{4}-\d{2}-\d{2}$/.test(date || "")) {
  console.error("usage: node .claude/tools/x-post-preview.mjs YYYY-MM-DD");
  process.exit(1);
}
const draftFile = path.join(draftsDir, `${date}.md`);
if (!existsSync(draftFile)) {
  console.error(`no draft at ${draftFile}`);
  process.exit(1);
}

const draft = readFileSync(draftFile, "utf8").replace(/^﻿/, "").replace(/\r\n/g, "\n").trimStart();
const blockedLines = draft.startsWith("BLOCKED") ? draft.split("\n\n")[0].split("\n").slice(1).map((l) => l.replace(/^- /, "")) : [];
const sections = Object.fromEntries(
  draft.split(/^## /m).slice(1).map((part) => {
    const [heading, ...rest] = part.split("\n");
    return [heading.trim(), rest.join("\n").trim()];
  }),
);
const post = sections["Post"] || "";
const reply = sections["Reply"] || "";
const thread = (sections["Thread"] || "")
  .split(/\n\s*-{3,}\s*\n/)
  .map((t) => t.trim())
  .filter((t) => t && !/^none today\.?$/i.test(t));
const clipBlock = sections["Clip"] || "";
const clipPath = (clipBlock.match(/^Path:\s*(.+)$/m) || [])[1]?.trim();
const altText = (clipBlock.match(/^Alt text:\s*(.+)$/m) || [])[1]?.trim() || "";
if (!post) blockedLines.push("the draft has no Post section");
const blocked = blockedLines.length > 0;

const escape = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const xLength = (s) =>
  [...s.replace(/(https?:\/\/\S+)|\b[\w-]+(\.[\w-]+)*\.(com|org|net|io|dev|ai|app|co)\b(\/\S*)?/gi, "x".repeat(23))].reduce(
    (n, ch) => n + (ch.codePointAt(0) > 0x10ff ? 2 : 1),
    0,
  );

mkdirSync(outDir, { recursive: true });
const video = path.join(outDir, "cafe.mp4");
const poster = path.join(outDir, "poster.jpg");
rmSync(video, { force: true });
rmSync(poster, { force: true });
const captureDir = path.join(root, "web", "demo-capture") + path.sep;
const clip = clipPath ? path.resolve(root, clipPath) : "";
const clipAllowed =
  clip.toLowerCase().startsWith(captureDir.toLowerCase()) &&
  clip.toLowerCase().endsWith(".mp4") &&
  !clip.includes(`${path.sep}.raw${path.sep}`) &&
  existsSync(clip);
let hasClip = false;
if (clipPath && !clipAllowed) console.error(`clip skipped: ${clipPath} is not an mp4 in web/demo-capture/`);
if (clipAllowed && !blocked) {
  copyFileSync(clip, video);
  const probe = spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", video], { encoding: "utf8" });
  const seconds = Number.parseFloat(probe.stdout);
  if (!seconds) console.error("ffprobe gave no duration; poster taken at 7 s");
  spawnSync("ffmpeg", ["-v", "error", "-y", "-ss", String(Math.round((seconds || 10) * 0.7)), "-i", video, "-frames:v", "1", "-q:v", "3", poster]);
  if (!existsSync(poster)) console.error("no poster frame was made");
  hasClip = true;
}

const count = xLength(post);
const copyCard = (title, note, id, label) =>
  `<div class="card"><h2>${title}</h2><p>${note}</p><button type="button" data-copy="${id}">${label}</button></div>`;
const blockedBanner = blocked
  ? `<div class="blocked" role="alert"><b>Blocked: do not post this draft.</b><ul>${blockedLines.map((l) => `<li>${escape(l)}</li>`).join("")}</ul></div>`
  : "";
const threadHtml = thread.map((t, i) => `<div class="reply">Thread ${i + 2}<p id="thread${i}">${escape(t)}</p></div>`).join("");
const videoHtml = hasClip
  ? `<video src="cafe.mp4" poster="${existsSync(poster) ? "poster.jpg" : ""}" controls autoplay muted loop playsinline aria-label="${escape(altText || "Progress clip")}"></video>`
  : `<div class="noclip">No clip today. Post the text on its own, or reuse an earlier clip.</div>`;

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Today's X post</title>
<meta name="claude:search" content="A ready-to-post preview of a build-in-public social post about a 3D virtual cafe project. It shows the post text with a character meter, the video clip playing, the reply with the code link, the alt text, and copy buttons for each part. Like a social media post composer preview or a posting checklist.">
<style>
:root{color-scheme:dark;--bg:#1d1424;--panel:#2a1d33;--ink:#f6efe6;--mute:#b9aabf;--line:#3e2d48;--wood:#e08a3c;--leaf:#7fbf6a;--stop:#ff7a6b}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 system-ui,"Segoe UI",sans-serif;overflow-x:clip}
.wrap{max-width:1180px;margin:0 auto;padding:24px 16px 48px;display:grid;gap:24px;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);align-items:start}
@media(max-width:860px){.wrap{grid-template-columns:minmax(0,1fr)}}
h1{grid-column:1/-1;margin:0;font-size:clamp(30px,5vw,48px);line-height:1.05;font-weight:800}
h1 span{color:var(--wood)}
.blocked{grid-column:1/-1;background:var(--stop);color:#1d1424;border-radius:14px;padding:14px 18px}
.blocked ul{margin:6px 0 0}
.post{background:var(--panel);border-radius:16px;padding:18px;border:1px solid var(--line)}
.who{display:flex;gap:12px;align-items:center;margin-bottom:12px}
.av{width:44px;height:44px;border-radius:50%;background:var(--wood);color:#1d1424;display:grid;place-items:center;font-weight:800}
.who b{display:block}.who small{color:var(--mute)}
.text{font-size:18px;margin:0 0 14px;white-space:pre-wrap}
video{width:100%;display:block;border-radius:12px;background:#000}
.noclip{border:2px dashed var(--line);border-radius:12px;padding:40px 16px;text-align:center;color:var(--mute)}
.reply{margin-top:14px;padding-top:14px;border-top:1px solid var(--line);color:var(--mute)}
.reply p{margin:4px 0 0;color:var(--ink);white-space:pre-wrap}
aside{display:grid;gap:14px}
.card{background:var(--panel);border-radius:14px;padding:16px;border:1px solid var(--line)}
.card h2{margin:0 0 8px;font-size:17px}
.card p{margin:0 0 12px;color:var(--mute)}
.meter{height:10px;border-radius:5px;background:var(--line);overflow:hidden;margin:6px 0 4px}
.meter i{display:block;height:100%;background:${count > 280 ? "var(--stop)" : "var(--leaf)"}}
button{font:inherit;font-weight:600;min-height:44px;padding:8px 16px;border-radius:10px;border:0;background:var(--wood);color:#1d1424;cursor:pointer}
button:focus-visible{outline:3px solid var(--ink);outline-offset:2px}
ol{margin:0;padding-left:20px}li{margin:6px 0}
code{background:var(--bg);padding:1px 6px;border-radius:5px;font-size:14px;overflow-wrap:anywhere}
.note{grid-column:1/-1;color:var(--mute);font-size:14px;margin:0}
</style>
</head>
<body>
<div class="wrap">
<h1>${blocked ? "Today's post <span>needs a fix</span>" : "Today's post is <span>ready to go</span>"}</h1>
${blockedBanner}
<section class="post" aria-label="Post preview">
<div class="who"><div class="av">KD</div><div><b>Kai Dove</b><small>Building Open Kitchen in public</small></div></div>
<p class="text" id="postText">${escape(post)}</p>
${videoHtml}
${threadHtml}
<div class="reply">Reply under it<p id="replyText">${escape(reply)}</p></div>
</section>
<aside>
<div class="card"><h2>Post text</h2><div class="meter"><i style="width:${Math.min(100, (100 * count) / 280).toFixed(1)}%"></i></div><p>${count} of 280 characters, about, by X's count.</p>${blocked ? "" : `<button type="button" data-copy="postText">Copy post</button>`}</div>
${blocked ? "" : thread.map((_, i) => copyCard(`Thread post ${i + 2}`, "Post it as a reply to the one before.", `thread${i}`, "Copy")).join("")}
${blocked ? "" : copyCard("Reply", "Put the link in a reply, not the main post.", "replyText", "Copy reply")}
${altText && !blocked ? `<div class="card"><h2>Video alt text</h2><p id="altText">${escape(altText)}</p><button type="button" data-copy="altText">Copy alt text</button></div>` : ""}
${blocked ? "" : `<div class="card"><h2>Post it</h2><ol><li>Copy the post into X.</li>${hasClip ? `<li>Attach the video. Its full path:<br><code id="clipPath">${escape(clip)}</code><br><button type="button" data-copy="clipPath">Copy video path</button></li><li>Paste the alt text on the video.</li>` : ""}<li>Post, then reply with the code link.</li></ol></div>`}
</aside>
<p class="note">${hasClip ? "The video uses the project's made-up demo data. " : ""}Drafted by the x-poster agent for ${escape(date)} from that day's commits.</p>
</div>
<script>
{
document.querySelectorAll('button[data-copy]').forEach(b => b.addEventListener('click', async () => {
  const text = document.getElementById(b.dataset.copy).textContent;
  const label = b.textContent;
  try { await navigator.clipboard.writeText(text); b.textContent = 'Copied'; }
  catch { b.textContent = 'Select and copy the text'; }
  setTimeout(() => { b.textContent = label; }, 1600);
}));
}
</script>
</body>
</html>
`;

writeFileSync(path.join(outDir, "index.html"), html);
console.log(JSON.stringify({ page: path.join(outDir, "index.html"), video: hasClip ? video : null, poster: hasClip && existsSync(poster) ? poster : null, blocked }));
