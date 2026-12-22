import { readFileSync, writeFileSync, existsSync, appendFileSync, mkdirSync } from "node:fs";
import path from "node:path";

const root = path.resolve(process.env.CLAUDE_PROJECT_DIR || process.cwd());
const draftsDir = path.join(root, "docs", "private", "x-posts");
const readableFiles = [path.join(root, "CHANGELOG.md"), path.join(root, "docs", "BUILD_JOURNAL.md")];
const allowedCommands = [
  /^git log --since="\d{4}-\d{2}-\d{2}" --format="%h %ad %s" --date=short$/,
  /^git log -n \d{1,3} --format="%h %ad %s" --date=short$/,
  /^git show --stat [0-9a-f]{7,40}$/,
  /^npm --prefix web run capture:progress$/,
  /^node \.claude\/hooks\/x-poster-guard\.mjs check docs\/private\/x-posts\/\d{4}-\d{2}-\d{2}\.md$/,
];
const moneyOrSales = [
  /[$€£]\s?\d/,
  /\d[\d,.]*\s?(usd|dollars?|grand|k|m)\b/i,
  /\d[\d,.]*\s*%?\s*(in\s+)?(sales|revenue|profit|margin|cups|orders|customers|transactions|tips)/i,
  /(sales|revenue|profit|margin|cups|orders|customers|transactions|price[sd]?|cost|wholesale|payroll|tips|invoices?)\D{0,20}\d/i,
];
const draftHeadings = ["## Post", "## Thread", "## Reply"];

const same = (a, b) => path.relative(a, b) === "";
const inside = (p, dir) => {
  const rel = path.relative(dir, p);
  return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
};
const resolve = (p) => {
  if (typeof p !== "string" || p.trim() === "") throw new Error("missing path");
  return path.resolve(root, p);
};
const readable = (target) => readableFiles.some((f) => same(f, target)) || inside(target, draftsDir);

let current = "unknown";

function log(decision, reason = "") {
  try {
    mkdirSync(draftsDir, { recursive: true });
    appendFileSync(path.join(draftsDir, "guard.log"), `${new Date().toISOString()} ${decision} ${current}${reason ? ` (${reason})` : ""}\n`);
  } catch {}
}

function block(reason) {
  log("REFUSED", reason);
  process.stderr.write(`x-poster guard: ${reason}\n`);
  process.exit(2);
}

function checkTool(input) {
  const tool = input.tool_name;
  const args = input.tool_input || {};
  if (tool === "SubagentHandback") return;
  if (tool === "Write" || tool === "Edit") {
    if (!inside(resolve(args.file_path), draftsDir)) block("writes are allowed only in docs/private/x-posts/");
    return;
  }
  if (tool === "Bash") {
    const command = String(args.command || "").trim();
    if (!allowedCommands.some((rule) => rule.test(command))) block(`command not on the allow-list: ${command}`);
    return;
  }
  if (tool === "Read") {
    if (!readable(resolve(args.file_path))) {
      block("reads are allowed only for CHANGELOG.md, docs/BUILD_JOURNAL.md and docs/private/x-posts/");
    }
    return;
  }
  if (tool === "Grep" || tool === "Glob") {
    if (!readable(resolve(args.path))) block("search only docs/private/x-posts/, CHANGELOG.md or docs/BUILD_JOURNAL.md");
    const pattern = String((tool === "Glob" ? args.pattern : args.glob) || "");
    if (pattern.includes("..") || path.isAbsolute(pattern)) block("search patterns may not leave the allowed folder");
    return;
  }
  block(`tool ${tool} is not allowed for x-poster`);
}

function privateNamePattern() {
  if (process.env.PRIVATE_NAME_PATTERN) return process.env.PRIVATE_NAME_PATTERN;
  const envFile = path.join(root, ".env");
  if (!existsSync(envFile)) return null;
  const line = readFileSync(envFile, "utf8").split(/\r?\n/).find((l) => l.startsWith("PRIVATE_NAME_PATTERN="));
  return line ? line.slice("PRIVATE_NAME_PATTERN=".length).trim().replace(/^["']|["']$/g, "") : null;
}

const normalise = (s) => s.normalize("NFKC").replace(/[​-‍⁠﻿]/g, "");
const squeeze = (s) => normalise(s).replace(/[\s\-_.·]/g, "");

function xLength(post) {
  const withLinks = post.replace(/(https?:\/\/\S+)|\b[\w-]+(\.[\w-]+)*\.(com|org|net|io|dev|ai|app|co)\b(\/\S*)?/gi, "x".repeat(23));
  return [...withLinks].reduce((n, ch) => n + (ch.codePointAt(0) > 0x10ff ? 2 : 1), 0);
}

function section(text, heading) {
  const parts = text.split(/^## /m);
  const match = parts.find((p) => p.startsWith(heading.slice(3)));
  return match ? match.slice(heading.length - 3).trim() : "";
}

function stripOldHeader(text) {
  if (!text.startsWith("BLOCKED")) return text;
  const end = text.indexOf("\n\n");
  return end === -1 ? "" : text.slice(end + 2);
}

function checkDraft(file) {
  let target;
  try {
    target = resolve(file);
  } catch {
    target = "";
  }
  if (!target || !inside(target, draftsDir) || !existsSync(target)) {
    console.log("BLOCKED: the draft must be an existing file in docs/private/x-posts/");
    process.exit(1);
  }
  const text = stripOldHeader(normalise(readFileSync(target, "utf8")));
  const problems = [];
  const pattern = privateNamePattern();
  if (!pattern) problems.push("PRIVATE_NAME_PATTERN is not set, so the name check could not run");
  const name = pattern ? new RegExp(pattern, "i") : null;
  const squeezedName = pattern ? new RegExp(pattern.replace(/\[\[:space:\]_-\]\*|\\s\*|\[\\s_-\]\*/g, ""), "i") : null;
  const post = section(text, "## Post");
  if (!post) problems.push('no "## Post" section found');
  const posts = [post, ...section(text, "## Thread").split(/\n\s*(?:---)?\s*\n/), section(text, "## Reply")]
    .map((p) => p.trim())
    .filter((p) => p && p.toLowerCase() !== "none today.");
  posts.forEach((p, i) => {
    const n = xLength(p);
    if (n > 280) problems.push(`post ${i + 1} is ${n} characters by X's count, over 280`);
  });
  text.split(/\r?\n/).forEach((line, i) => {
    if (name && (name.test(line) || squeezedName.test(squeeze(line)))) problems.push(`line ${i + 1}: the business's private name`);
    if (moneyOrSales.some((rule) => rule.test(line))) problems.push(`line ${i + 1}: a money, price or sales figure`);
  });
  if (problems.length === 0) {
    writeFileSync(target, text);
    console.log(`OK (main post ${xLength(post)} of 280 characters)`);
    return;
  }
  writeFileSync(target, `BLOCKED: do not post until fixed\n${problems.map((p) => `- ${p}`).join("\n")}\n\n${text}`);
  console.log(`BLOCKED\n${problems.join("\n")}`);
  process.exit(1);
}

process.on("uncaughtException", (e) => {
  if (process.argv[2] === "check") {
    console.log(`BLOCKED: the check failed (${e.message})`);
    process.exit(1);
  }
  block(`guard error (${e.message})`);
});

if (process.argv[2] === "check") {
  checkDraft(process.argv[3]);
} else {
  const input = JSON.parse(readFileSync(0, "utf8"));
  current = String(input.tool_name || "unknown");
  checkTool(input);
  log("ALLOWED");
}
