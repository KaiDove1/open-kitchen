import { cafeCharacterColor } from "@/lib/theme";

export const GITHUB_URL = "https://github.com/KaiDove1/open-kitchen";
export const DEMO_PATH = "/demo";

export type Roster = { name: string; colour: string; line: string; code: boolean };

const outfit = cafeCharacterColor.outfit;

export const ROSTER: readonly Roster[] = [
  { name: "Manager", colour: outfit.navy, line: "Splits a mission by region and hands out the work. Plain code, no model.", code: true },
  { name: "Scouts", colour: outfit.sage, line: "Three of them search the web in parallel and write leads with a source.", code: false },
  { name: "Analyst", colour: outfit.plum, line: "A model writes the reasons; the score and the rank are computed in code.", code: false },
  { name: "Menu agent", colour: outfit.rust, line: "Reads competitor pages and keeps only prices that were checked.", code: false },
  { name: "Pricer", colour: outfit.mustard, line: "Every price cites its evidence. Plain code, no model.", code: true },
  { name: "Forecaster", colour: outfit.teal, line: "Sizes cups, staff and prep. Plain code, no model.", code: true },
  { name: "Drafter", colour: outfit.berry, line: "A code template plus one model paragraph: the application letter.", code: false },
  { name: "Checker", colour: outfit.charcoal, line: "Reads the draft from the database on its own path. It can only fail a draft.", code: false },
];

export const TRUST: readonly { title: string; body: string }[] = [
  { title: "Numbers are computed in code", body: "The pricer, forecaster and manager do not use a model, because a number that can be computed should not be guessed. Models write words only." },
  { title: "The checker can only fail", body: "It loads the draft, lead, price plan and forecast by id with its own parser, and it can send a draft back or to a person. It can never pass one by itself." },
  { title: "Tools are read-only", body: "Business data is reached through a read-only MCP server, and scouts, which read web pages, never get those tools." },
  { title: "An approval gate", body: "Anything that sends, spends or changes a price waits in approvals. Approving records the owner's decision and sends nothing." },
  { title: "One append-only record", body: "Every agent action is one row in the events table. The ops view, the replay and the cafe view are all drawn from those rows, so a replay costs $0." },
];

export const MEASURED: readonly { figure: string; what: string; caveat: string }[] = [
  { figure: "22 of 22", what: "Checker, code layer: seeded errors caught", caveat: "22 letters with one seeded error. The seeded errors use words from the code's own lists, so this tests the code, not the model." },
  { figure: "10 of 10", what: "Checker, code layer: clean letters passed", caveat: "10 clean letters." },
  { figure: "61 of 63", what: "Checker, model layer (Haiku): runs that caught an invented claim", caveat: "21 paragraphs with an invented claim, 3 runs each. False alarms in 7 of 33 runs. The labels were written by Claude, not yet by the owner." },
  { figure: "21 of 21", what: "Checker, model layer (Opus): runs that caught an invented claim", caveat: "Same paragraphs, 1 run each; false alarms in 0 of 11. Run once, so a fresh held-out set must still confirm it." },
  { figure: "$0", what: "Cost of a replay", caveat: "It reads stored rows and calls no model." },
  { figure: "$0.102", what: "Median model API spend per real mission (15 missions)", caveat: "Lowest $0.037, highest $0.32, measured from the event log before the checker moved to Opus." },
];

export const NOT_CLAIMED =
  "Not claimed: forecaster or analyst accuracy (pipeline checks on random demo data), scout recall, or whole-mission quality.";

export const STACK: readonly string[] = [
  "Python 3.11",
  "Claude models (Haiku, Sonnet, Opus)",
  "MCP server",
  "PostgreSQL",
  "Next.js",
  "React",
  "three.js",
  "TypeScript",
  "Playwright",
  "GitHub Actions",
];

export type FlowNode = { id: string; label: string; sub?: string; x: number; y: number; colour: string; gate?: boolean };

export const FLOW_NODES: readonly FlowNode[] = [
  { id: "manager", label: "Manager", sub: "code", x: 70, y: 260, colour: outfit.navy },
  { id: "s1", label: "Scout 1", x: 240, y: 110, colour: outfit.sage },
  { id: "s2", label: "Scout 2", x: 240, y: 260, colour: outfit.sage },
  { id: "s3", label: "Scout 3", x: 240, y: 410, colour: outfit.sage },
  { id: "analyst", label: "Analyst", x: 410, y: 260, colour: outfit.plum },
  { id: "pricer", label: "Pricer", sub: "code", x: 570, y: 260, colour: outfit.mustard },
  { id: "forecaster", label: "Forecaster", sub: "code", x: 730, y: 260, colour: outfit.teal },
  { id: "drafter", label: "Drafter", x: 890, y: 260, colour: outfit.berry },
  { id: "checker", label: "Checker", x: 1050, y: 260, colour: outfit.charcoal },
  { id: "gate", label: "Approval", sub: "owner gate", x: 1050, y: 430, colour: "#ca8a04", gate: true },
];

export const FLOW_EDGES: readonly { from: string; to: string }[] = [
  { from: "manager", to: "s1" },
  { from: "manager", to: "s2" },
  { from: "manager", to: "s3" },
  { from: "s1", to: "analyst" },
  { from: "s2", to: "analyst" },
  { from: "s3", to: "analyst" },
  { from: "analyst", to: "pricer" },
  { from: "pricer", to: "forecaster" },
  { from: "forecaster", to: "drafter" },
  { from: "drafter", to: "checker" },
  { from: "checker", to: "gate" },
];
