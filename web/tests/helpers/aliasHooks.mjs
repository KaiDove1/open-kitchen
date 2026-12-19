import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

function withExtension(file) {
  for (const candidate of [file, `${file}.ts`, `${file}.tsx`, path.join(file, "index.ts")]) {
    if (path.extname(candidate) && existsSync(candidate)) return candidate;
  }
  return null;
}

export async function resolve(specifier, context, next) {
  let target = null;
  if (specifier.startsWith("@/")) target = withExtension(path.join(root, specifier.slice(2)));
  else if (specifier.startsWith(".") && context.parentURL?.startsWith("file:") && !path.extname(specifier)) {
    target = withExtension(path.resolve(path.dirname(fileURLToPath(context.parentURL)), specifier));
  }
  if (target) return next(pathToFileURL(target).href, context);
  return next(specifier, context);
}

export async function load(url, context, next) {
  if (!url.includes("/app/cafe/room/")) return next(url, context);
  const { readFile } = await import("node:fs/promises");
  const { stripTypeScriptTypes } = await import("node:module");
  const source = await readFile(fileURLToPath(url), "utf8");
  return { format: "module", source: stripTypeScriptTypes(source, { mode: "transform" }), shortCircuit: true };
}
