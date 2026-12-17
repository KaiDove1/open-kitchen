import test from "node:test";
import assert from "node:assert/strict";
import { parseFrontmatter } from "../../lib/server/crew/agents.ts";
import { placeOf, buildEdges, LANES } from "../../lib/server/crew/layout.ts";
import { crewSnapshot } from "../../lib/server/crew/snapshot.ts";

test("parseFrontmatter: reads keys between the --- lines", () => {
  assert.deepEqual(parseFrontmatter("---\nname: a\nmodel: opus\n---\nbody: no"), { name: "a", model: "opus" });
});
test("parseFrontmatter: no block gives {}", () => {
  assert.deepEqual(parseFrontmatter("name: a\n"), {});
  assert.deepEqual(parseFrontmatter(""), {});
});
test("parseFrontmatter: values keep extra colons and quotes, CRLF and BOM are handled", () => {
  const r = parseFrontmatter('﻿---\r\ndescription: Use when: tests, time 12:30\r\ntools: "Read, Grep"\r\n---\r\n');
  assert.equal(r.description, "Use when: tests, time 12:30");
  assert.equal(r.tools, '"Read, Grep"'); // quotes are not stripped (documented behaviour)
});
test("parseFrontmatter: unclosed block still reads lines; lines without ': ' are skipped", () => {
  assert.deepEqual(parseFrontmatter("---\nname: a\nnovalue\nk:v\n"), { name: "a" });
});

test("placeOf: known agents, main, unknown", () => {
  assert.deepEqual(placeOf("main"), { group: "main", order: 0 });
  assert.deepEqual(placeOf("web-architect"), { group: "web", order: 0 });
  assert.deepEqual(placeOf("web-qa"), { group: "web", order: 5 });
  assert.deepEqual(placeOf("reviewer"), { group: "check", order: 1 });
  assert.deepEqual(placeOf("nobody"), { group: "other", order: 0 });
});

test("buildEdges: every endpoint is main or a known agent; kinds are valid", () => {
  const known = new Set(["main", ...Object.values(LANES).flat()]);
  const edges = buildEdges();
  assert.ok(edges.length > 0);
  for (const e of edges) {
    assert.ok(known.has(e.from), `unknown from ${e.from}`);
    assert.ok(known.has(e.to), `unknown to ${e.to}`);
    assert.ok(["handoff", "starts", "request"].includes(e.kind));
  }
  assert.equal(edges.filter((e) => e.kind === "starts").length, Object.values(LANES).flat().length);
});

test("crewSnapshot smoke: shape is complete and main is first (needs cwd web/)", async () => {
  const snap = await crewSnapshot(new Date("2026-01-01T00:00:00Z"));
  assert.equal(snap.generatedAt, "2026-01-01T00:00:00.000Z");
  assert.ok(Array.isArray(snap.members) && snap.members.length > 0);
  assert.equal(snap.members[0].name, "main");
  assert.ok(snap.edges.length > 0);
  assert.equal(typeof snap.logFound, "boolean");
  assert.equal(snap.recentWindowMinutes, 60);
});
